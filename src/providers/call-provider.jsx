"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { showNotification, startRinging } from "@/lib/client/chat-alerts";
import { createMesh } from "@/lib/client/call-mesh";
import {
  hasTwoCameras,
  openCamera,
  openDevices,
  openScreen,
} from "@/lib/client/call-devices";
import { deviceError } from "@/lib/client/chat-media";
import { isMuted, titleOf } from "@/lib/client/chat-names";
import { callText } from "@/lib/shared/chat";
import { pick } from "@/lib/shared/i18n";

const CallContext = createContext(null);
export function useCall() {
  return useContext(CallContext);
}

const OFF = { audio: true, video: false, screen: false, facing: "user" };
const stopAll = (tracks) => {
  for (const track of Object.values(tracks)) track?.stop();
};

/**
 * The call this tab is in, and calls that ring for the user. The server knows
 * who is in a call; sound and pictures go directly between the browsers.
 */
export function CallProvider({ children }) {
  const { user, lang, notify } = useTrainer();
  const { people, client, act, emit, subscribe, connections, alerts } =
    useChat();
  // `with` is the conversation, `id` is known once the server has the call.
  const [current, setCurrent] = useState(null);
  const [media, setMedia] = useState(OFF);
  const [picture, setPicture] = useState(null);
  const [peers, setPeers] = useState([]);
  const [canTurn, setCanTurn] = useState(false);
  const [dismissed, setDismissed] = useState(null);
  // What exists only while a call is on: tracks, connections, early signals.
  const session = useRef(null);
  const lastCall = useRef(null);

  const person = current && people?.find(({ id }) => id === current.with);
  const incoming = people?.find(
    ({ id, call }) =>
      call?.ringing.includes(user?.id) &&
      id !== current?.with &&
      call.id !== dismissed,
  );

  /** Ends the call here; the server hears about it from whoever calls this. */
  const close = useCallback(() => {
    const own = session.current;
    if (!own) return;
    session.current = null;
    own.mesh?.close();
    stopAll(own.tracks);
    setCurrent(null);
    setPeers([]);
    setPicture(null);
    setMedia(OFF);
  }, []);

  /** Resolves once the server knows. */
  const leave = useCallback(async () => {
    if (!current) return;
    const { with: id } = current;
    lastCall.current = null;
    close();
    await act("call-leave", { with: id, client }).catch(() => {});
  }, [act, client, close, current]);

  /** Shows others and oneself what the tracks now are. */
  const show = useCallback((own, update) => {
    if (session.current !== own) return;
    own.media = { ...own.media, ...update };
    const { tracks, mesh } = own;
    const video = tracks.screen || tracks.camera;
    mesh?.setTrack("audio", tracks.microphone);
    mesh?.setTrack("video", video);
    mesh?.setState(own.media);
    setMedia(own.media);
    setPicture((old) => {
      if (old?.getVideoTracks()[0] === video) return old;
      return video && new MediaStream([video]);
    });
  }, []);

  /** Starts a call, or joins the one that is on (`id`). */
  const enter = useCallback(
    async (chat, { video = false, id } = {}) => {
      if (current?.with === chat.id) return;
      // The server lets nobody into two calls at once.
      const left = leave();
      const own = {
        tracks: {},
        media: OFF,
        isGroup: chat.kind === "group",
        early: [],
        mesh: null,
      };
      session.current = own;
      setCurrent({ with: chat.id, id: null, video });
      try {
        const tracks = await openDevices({ video, isGroup: own.isGroup });
        // Hung up while the browser was still asking.
        if (session.current !== own) return stopAll(tracks);
        own.tracks = tracks;
      } catch (error) {
        if (session.current === own) close();
        return notify(deviceError(error, lang));
      }
      show(own, { video: !!own.tracks.camera });
      try {
        await left;
        const { call, iceServers } = await act(
          id ? "call-join" : "call-start",
          { with: chat.id, client, video, id },
        );
        if (session.current !== own)
          return void act("call-leave", { with: chat.id, client }).catch(
            () => {},
          );
        own.mesh = createMesh({
          client,
          iceServers,
          send: (to, data) => emit("signal", { to, data }),
          onChange: () =>
            session.current === own && setPeers(own.mesh?.peers() || []),
        });
        own.callId = call.id;
        lastCall.current = call.id;
        setCurrent((old) => ({ ...old, id: call.id }));
        show(own, {});
        // Events overtake the answer: it may already be over again.
        const latest = own.latest === undefined ? call : own.latest;
        if (latest?.id !== call.id) return close();
        own.mesh.sync(othersIn(latest, client));
        for (const { from, data } of own.early.splice(0))
          own.mesh.receive(from, data);
        hasTwoCameras()
          .then(setCanTurn)
          .catch(() => {});
      } catch (error) {
        if (session.current === own) close();
        notify(error.message);
      }
    },
    [act, client, close, current, emit, lang, leave, notify, show],
  );

  const onEvent = useEffectEvent((event) => {
    const own = session.current;
    if (event.type === "update") {
      const { call, from } = event.message;
      // The one who called hears why nobody is there.
      if (call?.id && call.id === lastCall.current && from === user.id)
        if (["declined", "missed"].includes(call.status))
          notify(callText(call, true, lang));
      return;
    }
    if (!own) return;
    if (event.type === "signal") {
      if (own.mesh) own.mesh.receive(event.from, event.data);
      else own.early.push(event);
    }
    if (event.type !== "call" || event.with !== current?.with) return;
    const { call } = event;
    own.latest = call;
    if (!own.mesh) return;
    if (call?.id !== own.callId) return close();
    // Joined from another tab, or removed from the group.
    if (!call.peers.some((peer) => peer.client === client)) return close();
    own.mesh.sync(othersIn(call, client));
  });
  useEffect(() => subscribe((event) => onEvent(event)), [subscribe]);

  // After an interruption the server may already have given up on this tab.
  const comeBack = useEffectEvent(async () => {
    const own = session.current;
    if (!own?.callId) return;
    try {
      const { call } = await act("call-join", {
        with: current.with,
        client,
        id: own.callId,
      });
      if (session.current === own) own.mesh.sync(othersIn(call, client));
    } catch {
      if (session.current === own) close();
    }
  });
  useEffect(() => {
    if (connections > 1) void comeBack();
  }, [connections]);

  // Closing the tab hangs up at once instead of after the server's patience.
  const hangUp = useEffectEvent(() => {
    if (!current) return;
    void fetch("/api/chat/call-leave", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ with: current.with, client }),
      keepalive: true,
    }).catch(() => {});
    close();
  });
  useEffect(() => {
    const onHide = () => hangUp();
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      hangUp();
    };
  }, []);
  useEffect(() => {
    if (!user) close();
  }, [user, close]);

  const ringingFor =
    incoming && !current && !isMuted(incoming) ? incoming.call.id : null;
  const announce = useEffectEvent(() => {
    if (!alerts.desktop || !document.hidden) return null;
    return showNotification(titleOf(incoming), {
      body: incoming.call.video
        ? pick(lang, "Đang gọi video cho bạn…", "Видеозвонок…")
        : pick(lang, "Đang gọi cho bạn…", "Звонит вам…"),
      tag: incoming.call.id,
      onClick() {},
    });
  });
  useEffect(() => {
    if (!ringingFor) return;
    const notification = announce();
    return () => notification?.close();
  }, [ringingFor]);
  useEffect(() => {
    if (ringingFor && alerts.sound) return startRinging(true);
  }, [ringingFor, alerts.sound]);

  const call = current && person?.call;
  const isAlone = !!call && call.id === current.id && call.peers.length < 2;
  const isCalling = isAlone && call.ringing.length > 0 && call.by === user?.id;
  useEffect(() => {
    if (isCalling) return startRinging(false);
  }, [isCalling]);

  /** Puts a newly opened track into the call, if that is still on. */
  function use(own, name, track, update) {
    if (session.current !== own) return track?.stop();
    own.tracks[name] = track;
    show(own, update);
  }
  function stop(own, name, update) {
    own.tracks[name]?.stop();
    use(own, name, null, update);
  }

  async function toggleCamera() {
    const own = session.current;
    if (own.tracks.camera) return stop(own, "camera", { video: false });
    try {
      const camera = await openCamera(own.media.facing, own.isGroup);
      use(own, "camera", camera, { video: true });
    } catch (error) {
      notify(deviceError(error, lang));
    }
  }

  async function turnCamera() {
    const own = session.current;
    const facing = own.media.facing === "user" ? "environment" : "user";
    // Phones open only one camera at a time.
    own.tracks.camera?.stop();
    const camera = await openCamera(facing, own.isGroup).catch(() => null);
    use(own, "camera", camera, { video: !!camera, facing });
  }

  function toggleMicrophone() {
    const own = session.current;
    const { microphone } = own.tracks;
    microphone.enabled = !microphone.enabled;
    show(own, { audio: microphone.enabled });
  }

  async function toggleScreen() {
    const own = session.current;
    const end = () => stop(own, "screen", { screen: false });
    if (own.tracks.screen) return end();
    try {
      const screen = await openScreen();
      if (!screen) return;
      // The browser has its own button to stop sharing.
      screen.onended = end;
      use(own, "screen", screen, { screen: true });
    } catch (error) {
      notify(deviceError(error, lang));
    }
  }

  const value = useMemo(
    () => ({
      /** The conversation whose call this tab is in. */
      person,
      current,
      call,
      isAlone,
      peers,
      media,
      picture,
      incoming,
      canTurn: canTurn && media.video,
      isMirrored: !media.screen && media.facing === "user",
      enter,
      leave,
      decline(chat) {
        setDismissed(chat.call.id);
        act("call-decline", { with: chat.id }).catch(() => {});
      },
      toggleCamera,
      turnCamera,
      toggleMicrophone,
      toggleScreen,
    }),
    [
      person,
      current,
      call,
      isAlone,
      peers,
      media,
      picture,
      incoming,
      canTurn,
      enter,
      leave,
      act,
      toggleCamera,
      turnCamera,
      toggleMicrophone,
      toggleScreen,
    ],
  );

  return <CallContext.Provider value={value}>{children}</CallContext.Provider>;
}

const othersIn = (call, client) =>
  call.peers.map((peer) => peer.client).filter((id) => id !== client);
