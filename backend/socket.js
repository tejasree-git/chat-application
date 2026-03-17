module.exports = (io) => {
  io.on("connection", (socket) => {
    console.log("New client connected:", socket.id);

    
    socket.on("identify", (data) => {
      socket.userId = data.userId;
      console.log(`User identified: ${data.userId}`);
    });

    
    socket.on("join-room", (roomId) => {
      socket.join(roomId);
      console.log(`Joined room: ${roomId}`);
    });

    
    socket.on("call-user", ({ currFrnd, offer }) => {
      console.log(`Calling user ${currFrnd}`);
      const targetSocket = [...io.sockets.sockets.values()].find(
        (s) => s.userId === currFrnd
      );
      if (targetSocket) {
        targetSocket.emit("incoming-call", {
          from: socket.userId,
          offer,
        });
      }
    });

    // Handle answer
    socket.on("answer-call", ({ to, answer }) => {
      const targetSocket = [...io.sockets.sockets.values()].find(
        (s) => s.userId === to
      );
      if (targetSocket) {
        targetSocket.emit("call-answered", {
          from: socket.userId,
          answer,
        });
      }
    });

    // Disconnect
    socket.on("disconnect", () => {
      console.log("🔴 Disconnected:", socket.userId || socket.id);
    });
  });
};
