// The two lines of every connection, always in this order.
const KINDS = ["audio", "video"];
// Enough for a small tile: everyone sends to everyone, so it adds up.
const VIDEO_BITS = 900000;

/**
 * The connections of one call: one to every other browser tab in it, each with
 * a line for sound and one for a picture. The picture line is there from the
 * start, so cameras and screens come and go without agreeing on it again.
 *
 * Of two tabs the one with the larger id makes the offers. They can therefore
 * never cross, and the other one only has to answer.
 *
 * `send(to, data)` passes a signal to another tab, `onChange` is called when
 * something changed in what `peers` returns.
 */
export function createMesh({ client, iceServers, send, onChange }) {
  const peers = new Map();
  const tracks = { audio: null, video: null };
  let state = {};

  const lineOf = (peer, kind) =>
    peer.connection.getTransceivers()[KINDS.indexOf(kind)];

  async function putTrack(peer, kind) {
    const line = lineOf(peer, kind);
    if (!line) return;
    await line.sender.replaceTrack(tracks[kind]);
    if (kind !== "video" || !tracks.video) return;
    const parameters = line.sender.getParameters();
    if (!parameters.encodings?.length) return;
    parameters.encodings[0].maxBitrate = VIDEO_BITS;
    await line.sender.setParameters(parameters).catch(() => {});
  }

  async function describe(peer, options) {
    const { connection } = peer;
    await connection.setLocalDescription(
      options && (await connection.createOffer(options)),
    );
    send(peer.id, { description: connection.localDescription.toJSON() });
  }

  async function handle(peer, data) {
    const { connection } = peer;
    if (data.state) {
      peer.state = data.state;
      onChange();
    }
    if (data.restart && peer.isOffering)
      await describe(peer, { iceRestart: true });
    if (data.description) {
      await connection.setRemoteDescription(data.description);
      for (const candidate of peer.early.splice(0))
        await connection.addIceCandidate(candidate);
      if (data.description.type === "offer") {
        for (const kind of KINDS) {
          lineOf(peer, kind).direction = "sendrecv";
          await putTrack(peer, kind);
        }
        await describe(peer);
      }
    }
    if (data.candidate) {
      if (connection.remoteDescription)
        await connection.addIceCandidate(data.candidate);
      else peer.early.push(data.candidate);
    }
  }

  /** Runs steps of one connection one after another. */
  function enqueue(peer, step) {
    peer.steps = peer.steps.then(step).catch((error) => {
      if (peer.connection.signalingState !== "closed")
        console.warn("[call]", error);
    });
  }

  function reconnect(peer) {
    if (peer.isOffering)
      enqueue(peer, () => describe(peer, { iceRestart: true }));
    else send(peer.id, { restart: true });
  }

  function open(id) {
    const connection = new RTCPeerConnection({ iceServers });
    const peer = {
      id,
      connection,
      isOffering: client > id,
      stream: new MediaStream(),
      state: {},
      // Candidates that came before there was a description to add them to.
      early: [],
      steps: Promise.resolve(),
    };
    peers.set(id, peer);
    connection.onicecandidate = ({ candidate }) =>
      candidate && send(id, { candidate: candidate.toJSON() });
    connection.ontrack = ({ track }) => {
      peer.stream.addTrack(track);
      onChange();
    };
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === "failed") reconnect(peer);
      onChange();
    };
    send(id, { state });
    if (peer.isOffering)
      enqueue(peer, async () => {
        for (const kind of KINDS) {
          connection.addTransceiver(kind, { direction: "sendrecv" });
          await putTrack(peer, kind);
        }
        await describe(peer);
      });
    return peer;
  }

  function drop(peer) {
    peers.delete(peer.id);
    peer.connection.onconnectionstatechange = null;
    peer.connection.close();
  }

  return {
    /** Connects to everyone in `ids` and lets go of everyone else. */
    sync(ids) {
      for (const peer of [...peers.values()])
        if (!ids.includes(peer.id)) drop(peer);
      for (const id of ids) if (!peers.has(id)) open(id);
      onChange();
    },
    receive(from, data) {
      if (!data || typeof data !== "object") return;
      const peer = peers.get(from) || open(from);
      enqueue(peer, () => handle(peer, data));
    },
    /** `track` is what everyone else now hears or sees, or null. */
    setTrack(kind, track) {
      if (tracks[kind] === track) return;
      tracks[kind] = track;
      for (const peer of peers.values())
        enqueue(peer, () => putTrack(peer, kind));
    },
    /** What others should know: which devices are on. */
    setState(next) {
      state = next;
      for (const id of peers.keys()) send(id, { state });
    },
    peers: () =>
      [...peers.values()].map(({ id, stream, state, connection }) => ({
        id,
        stream,
        state,
        connection: connection.connectionState,
      })),
    close() {
      for (const peer of [...peers.values()]) drop(peer);
    },
  };
}
