import React, { useContext } from "react"; // <-- useContext added
import { BrowserRouter, Routes, Route, useNavigate } from "react-router-dom"; // <-- useNavigate added

// Corrected import path, and AuthContext added
import { AuthProvider, AuthContext } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext"; // <-- SocketProvider added
// Import all pages
import Login from "./pages/Login";
import Register from "./pages/Register";
import VerifyOtp from "./pages/VerifyOtp";
import Home from "./pages/Home";
import Logout from "./pages/Logout";
import AddFriends from "./pages/AddFriends";
import { PeerProvider } from "./context/Peer";

// Simple Protected Route Component
const ProtectedRoute = ({ children }) => {
  // AuthContext and useNavigate are now defined here
  const { user, loading } = useContext(AuthContext);
  const navigate = useNavigate();

  if (loading) return <div>Loading...</div>;

  if (!user) {
    navigate("/login");
    return null;
  }

  return children;
};

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <PeerProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/verify-otp" element={<VerifyOtp />} />
              <Route exact path="/logout" element={<Logout />}></Route>
              <Route exact path="/addFriends" element={<AddFriends />}></Route>
              <Route
                path="/home"
                element={
                  <ProtectedRoute>
                    <Home />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </BrowserRouter>
        </PeerProvider>
      </SocketProvider>
    </AuthProvider>
  );
}
