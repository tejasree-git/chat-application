require("dotenv").config();
const express = require("express");
const { createServer } = require("node:http");
const { Server } = require("socket.io");
const connectToMongo = require("./db/db");
const cors = require("cors");

const app = express();
const server = createServer(app);


app.use(
  cors({
    origin: "http://localhost:3000", // Your React app URL
    methods: ["GET", "POST"],
    credentials: true,
  })
);


const io = new Server(server, {
  cors: {
    origin: "http://localhost:3000", // same as above
    methods: ["GET", "POST"],
    credentials: true,
  },
});


connectToMongo();


app.set("io", io);


require("./socket")(io);


app.use(express.json());


app.use("/", require("./routes/auth"));
app.use("/users", require("./routes/users"));

server.listen(5500, () => {
  console.log("Server running at http://localhost:5500");
});
