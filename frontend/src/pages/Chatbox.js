// src/components/ChatBox.jsx
import { useCallback, useEffect, useRef, useState, useContext } from "react";
import "./ChatBox.css";
import apiFetch from "../api";
import { SocketContext } from "../context/SocketContext";
import { usePeer } from "../context/Peer";

const ChatBox = ({ currFrnd, frndName }) => {
  const { socket, setRoomId, getRoomId } = useContext(SocketContext);
  const [chatHistory, setChatHistory] = useState([]);
  const [userId, setUserId] = useState("");
  const [msg, setMsg] = useState("");

  const { peer, createOffer, createAnswer, setRemoteAnswer, addIceCandidate, addLocalStream } = usePeer();

  const [callActive, setCallActive] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [localStream, setLocalStream] = useState(null);
  const remoteVideoRef = useRef(null);
  const localVideoRef = useRef(null);
  const divRef = useRef();

  const scrollToElement = () => {
    const { current } = divRef;
    if (current !== null) {
      current.scrollIntoView({ behavior: "smooth" });
    }
  };

  useEffect(() => {
    const fetchChatHistory = async () => {
      try {
        const res = await apiFetch(`users/messages/${currFrnd}`, {
          method: "GET",
        });
        const data = res;
        setChatHistory(data.messages);
        setUserId(data.yourId);

        const room = [data.yourId, currFrnd].sort().join("_");
        setRoomId(room);
        socket.emit("join-room", room);
        setTimeout(scrollToElement, 100);
      } catch (err) {
        console.error("Error fetching chat history:", err);
      }
    };

    if (currFrnd) fetchChatHistory();
  }, [currFrnd, socket, setRoomId]);

  useEffect(() => {
    const handleIncomingMsg = (data) => {
      setChatHistory((prev) => [...prev, data]);
      setTimeout(scrollToElement, 100); // auto scroll to last msg
    };

    if (getRoomId) socket.on("send-message", handleIncomingMsg);
    return () => socket.off("send-message", handleIncomingMsg);
  }, [getRoomId, socket]);

  useEffect(() => {
    let timer;
    if (callActive) {
      timer = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    } else {
      setCallDuration(0);
    }

    return () => clearInterval(timer);
  }, [callActive]);

  useEffect(() => {
    const onIncomingCall = async (payload) => {
      console.log("incoming-call", payload);
      const { from, offer } = payload;
      // auto-answer for now: create local stream, create answer and emit answer-call
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        setLocalStream(stream);
        addLocalStream(stream);
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;

        // set up peer callbacks
        peer.ontrack = (event) => {
          if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = event.streams[0];
          }
        };

        peer.onicecandidate = (evt) => {
          if (evt.candidate) {
            socket.emit("ice-candidate", {
              from: userId,
              toUserId: from,
              candidate: evt.candidate,
            });
          }
        };

        // create answer
        const answer = await createAnswer(offer);
        // send answer through socket
        socket.emit("answer-call", {
          from: userId,
          toUserId: from,
          answer,
        });

        setCallActive(true);
      } catch (err) {
        console.error("Error auto-answering incoming call:", err);
      }
    };

    const onCallAccepted = async (payload) => {
      const { answer } = payload;
      console.log("call accepted answer:", answer);
      // caller: set remote answer
      try {
        await setRemoteAnswer(answer);
      } catch (err) {
        console.error("Error setting remote answer:", err);
      }
    };

    const onRemoteIce = async (payload) => {
      const { candidate } = payload;
      if (candidate) {
        try {
          await addIceCandidate(candidate);
        } catch (err) {
          console.warn("failed to add remote ice", err);
        }
      }
    };

    socket.on("incoming-call", onIncomingCall);
    socket.on("call-accepted", onCallAccepted);
    socket.on("ice-candidate", onRemoteIce);

    return () => {
      socket.off("incoming-call", onIncomingCall);
      socket.off("call-accepted", onCallAccepted);
      socket.off("ice-candidate", onRemoteIce);
    };
  }, [socket, peer, userId, createAnswer, addLocalStream, setRemoteAnswer, addIceCandidate]);

  const handleClick = async (e) => {
    e.preventDefault();
    if (!msg.trim()) return;

    try {
      await fetch("http://localhost:5500/users/sendMsg", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          to: currFrnd,
          content: msg,
        }),
      });
      setMsg("");
      setTimeout(scrollToElement, 100);
    } catch (err) {
      console.error("Error sending message:", err);
    }
  };

  // Initiate call (caller)
  const callFrnd = useCallback(
    async (e) => {
      if (e && e.preventDefault) e.preventDefault();
      setCallActive(true);
      console.log("Calling friend", currFrnd);

      try {
        // get local media
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
        setLocalStream(stream);
        addLocalStream(stream);

        if (localVideoRef.current) localVideoRef.current.srcObject = stream;

        // peer event handlers
        peer.ontrack = (event) => {
          if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = event.streams[0];
          }
        };

        peer.onicecandidate = (evt) => {
          if (evt.candidate) {
            socket.emit("ice-candidate", {
              from: userId,
              toUserId: currFrnd,
              candidate: evt.candidate,
            });
          }
        };

        // create offer on peer, set local description (createOffer already set it)
        const offer = await createOffer();

        // Send via socket (the server then emits incoming-call to the room)
        socket.emit("call-user", {
          from: userId,
          currFrnd,
          offer,
          fromName: localStorage.getItem("username") || "Caller",
        });
      } catch (err) {
        console.error("Error starting call:", err);
        setCallActive(false);
      }
    },
    [peer, currFrnd, socket, userId, createOffer, addLocalStream]
  );

  // hangup
  const endCall = () => {
    setCallActive(false);
    setCallDuration(0);
    // stop local tracks
    if (localStream) {
      localStream.getTracks().forEach((t) => t.stop());
      setLocalStream(null);
    }
    // close peer (optionally recreate it) - for simplicity reload page or you can recreate RTCPeerConnection
    // as we hold one peer instance in context, you might need to reload or recreate the connection
  };

  const formatDuration = (secs) => {
    const minutes = Math.floor(secs / 60)
      .toString()
      .padStart(2, "0");
    const seconds = (secs % 60).toString().padStart(2, "0");
    return `${minutes}:${seconds}`;
  };

  return (
    <div className="chatbox">
      <div className="chatbox-header">
        <div>
          <h2>{frndName}</h2>
        </div>
        <div className="chatbox-icons">
          <ion-icon
            style={{ cursor: "pointer" }}
            name="call-outline"
            onClick={callFrnd}
          ></ion-icon>
          <ion-icon name="videocam-outline"></ion-icon>
          <ion-icon name="search-outline"></ion-icon>
          <ion-icon name="ellipsis-horizontal-outline"></ion-icon>
        </div>
      </div>

      <div className="chatbox-messages">
        {chatHistory.map((chat, idx) =>
          chat.from === userId ? (
            <div key={idx} className="chat-outgoing">
              <div className="msg blue">{chat.content}</div>
              <span className="time">
                {new Date(chat.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          ) : (
            <div key={idx} className="chat-incoming">
              <div className="msg white">{chat.content}</div>
              <span className="time">
                {new Date(chat.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
          )
        )}
        <div className="bottom-msg" ref={divRef}></div>
      </div>

      {/* video elements (hidden until call) */}
      {callActive && (
        <div className="callbox-modal">
          <div className="callbox-container">
            <div style={{ display: "flex", gap: 12 }}>
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                style={{ width: 120, height: 90, borderRadius: 8 }}
              />
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                style={{ width: 240, height: 180, borderRadius: 8 }}
              />
            </div>

            <h2 className="callbox-name-large">{frndName}</h2>
            <p className="callbox-status">In Call</p>
            <p className="callbox-duration-large">{formatDuration(callDuration)}</p>

            <ion-icon
              name="call-outline"
              className="callbox-end-icon"
              onClick={endCall}
              title="End Call"
            ></ion-icon>
          </div>
        </div>
      )}

      <form className="chatbox-input" onSubmit={handleClick}>
        <ion-icon name="happy-outline" class="emoji-icon" />
        <input
          name="msgbox"
          placeholder="Your message"
          value={msg}
          onChange={(e) => setMsg(e.target.value)}
        />
        <button type="submit" style={{ background: "transparent", border: 0 }}>
          <ion-icon name="send" class="send-icon" />
        </button>
      </form>
    </div>
  );
};

export default ChatBox;
