import React, { createContext, useContext, useMemo, useEffect } from "react";

const PeerContext = createContext(null);

export const usePeer = () => useContext(PeerContext);

export const PeerProvider = (props) => {
  const peer = useMemo(
    () =>
      new RTCPeerConnection({
        iceServers: [
          { urls: ["stun:stun.l.google.com:19302", "stun:global.stun.twilio.com:3478"] },
        ],
      }),
    []
  );

  const createOffer = async () => {
    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);
    return offer;
  };

  const createAnswer = async (remoteOffer) => {
    await peer.setRemoteDescription(new RTCSessionDescription(remoteOffer));
    const answer = await peer.createAnswer();
    await peer.setLocalDescription(answer);
    return answer;
  };

  const setRemoteAnswer = async (answer) => {
    await peer.setRemoteDescription(new RTCSessionDescription(answer));
  };

  const addIceCandidate = async (candidate) => {
    try {
      if (!candidate) return;
      await peer.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (err) {
      console.warn("addIceCandidate error", err);
    }
  };

  const addLocalStream = (stream) => {
    stream.getTracks().forEach((t) => peer.addTrack(t, stream));
  };

  useEffect(() => {
    peer.oniceconnectionstatechange = () =>
      console.log("ICE state:", peer.iceConnectionState);
  }, [peer]);

  return (
    <PeerContext.Provider
      value={{
        peer,
        createOffer,
        createAnswer,
        setRemoteAnswer,
        addIceCandidate,
        addLocalStream,
      }}
    >
      {props.children}
    </PeerContext.Provider>
  );
};
