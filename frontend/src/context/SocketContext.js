import React, { createContext, useMemo, useState, useEffect } from "react";
import io from "socket.io-client";

export const SocketContext = createContext();

export const useSocket = () => React.useContext(SocketContext);

export const SocketProvider = ({ children, userId }) => {
  const [roomId, setRoomId] = useState(null);

  const socket = useMemo(
    () =>
      io("http://localhost:5500", {
        transports: ["websocket"],
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
      }),
    []
  );


  useEffect(() => {

    socket.on("connect", () => {
      if (userId) {
        socket.emit("identify", { userId });
        console.log("Identified as:", userId);
      }
    });

    return () => socket.disconnect();
  }, [socket, userId]);

  const getRoomId = () => roomId;

  return (
    <SocketContext.Provider value={{ socket, setRoomId, getRoomId }}>
      {children}
    </SocketContext.Provider>
  );
};
