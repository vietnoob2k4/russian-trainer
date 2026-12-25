"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import {
  decryptE2eeText,
  deriveConversationKey,
  encryptE2eeText,
  getOrCreateIdentity,
  safetyFingerprint,
} from "./e2ee";

/**
 * Manages optional 1-1 E2EE ("Secret Chat") keys for the active conversation.
 * Only the public key is ever uploaded to the server; private keys remain in
 * this browser's IndexedDB/localStorage.
 */
export function useE2ee(person) {
  const { user } = useTrainer();
  const { act } = useChat();
  const isDirect = person?.kind === "person";
  const secretChat = isDirect && !!person?.secretChat;
  const peerId = isDirect ? person.id : null;

  const [state, setState] = useState({
    ready: false,
    waitingForPeer: false,
    myKeyId: "",
    peerKeyId: "",
    fingerprint: "",
    error: "",
  });
  const sharedKeyRef = useRef(null);
  const myKeyIdRef = useRef("");
  const peerKeyIdRef = useRef("");
  const cacheRef = useRef(new Map());
  const [cacheVersion, setCacheVersion] = useState(0);

  const syncKeys = useCallback(async () => {
    if (!isDirect || !user?.id || !peerId) return null;
    try {
      const identity = await getOrCreateIdentity(user.id);
      myKeyIdRef.current = identity.keyId;
      await act("e2ee-key", {
        publicKey: identity.publicJwk,
        keyId: identity.keyId,
      });
      const info = await act("e2ee-peer", { with: peerId });
      if (!info?.peer?.publicKey) {
        sharedKeyRef.current = null;
        peerKeyIdRef.current = "";
        setState({
          ready: false,
          waitingForPeer: true,
          myKeyId: identity.keyId,
          peerKeyId: "",
          fingerprint: "",
          error: "",
        });
        return { identity, peer: null };
      }
      const key = await deriveConversationKey(
        identity.privateKey,
        info.peer.publicKey,
        info.conversationId || [user.id, peerId].sort().join(":"),
      );
      const fingerprint = await safetyFingerprint(
        identity.publicJwk,
        info.peer.publicKey,
      );
      sharedKeyRef.current = key;
      peerKeyIdRef.current = info.peer.keyId;
      cacheRef.current.clear();
      setCacheVersion((v) => v + 1);
      setState({
        ready: true,
        waitingForPeer: false,
        myKeyId: identity.keyId,
        peerKeyId: info.peer.keyId,
        fingerprint,
        error: "",
      });
      return { identity, peer: info.peer, key, fingerprint };
    } catch (err) {
      setState((old) => ({
        ...old,
        ready: false,
        error: err.message || "Không khởi tạo được khóa E2EE.",
      }));
      return null;
    }
  }, [act, isDirect, peerId, user?.id]);

  useEffect(() => {
    sharedKeyRef.current = null;
    peerKeyIdRef.current = "";
    cacheRef.current.clear();
    if (!secretChat) {
      setState({
        ready: false,
        waitingForPeer: false,
        myKeyId: "",
        peerKeyId: "",
        fingerprint: "",
        error: "",
      });
      return;
    }
    void syncKeys();
  }, [secretChat, peerId, syncKeys]);

  const encrypt = useCallback(async (text) => {
    const key = sharedKeyRef.current;
    if (!key || !myKeyIdRef.current || !peerKeyIdRef.current) return null;
    return encryptE2eeText(key, text, myKeyIdRef.current, peerKeyIdRef.current);
  }, []);

  const decryptMessage = useCallback((message) => {
    if (!message?.e2ee) return null;
    const hit = cacheRef.current.get(message.id);
    if (hit !== undefined) return hit;
    const key = sharedKeyRef.current;
    if (!key) return null;
    // Kick off async decrypt and trigger a gentle re-render once ready.
    cacheRef.current.set(message.id, undefined);
    void decryptE2eeText(key, message.e2ee).then((plain) => {
      cacheRef.current.set(message.id, plain);
      setCacheVersion((v) => v + 1);
    });
    return undefined;
  }, []);

  return {
    ...state,
    secretChat,
    cacheVersion,
    syncKeys,
    encrypt,
    decryptMessage,
  };
}
