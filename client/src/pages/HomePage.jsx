import React from "react";

export default function HomePage() {
  const mainContainer = {
    backgroundColor: "#e9e2e2",
    direction: "ltr",
    height: "100vh",
  };

  const createJoinCards = {
    display: "flex",
  };

  const createCard = {
    backgroundColor: "white",
    marginRight: "10px",
  };

  const joinCard = {
    backgroundColor: "white",
  };

  return (
    <div style={mainContainer}>
      <h1>Welcome back,</h1>
      <h3>Create an adventure or join a game.</h3>
      <div style={createJoinCards}>
        <div style={createCard}>
          <h3>Create a game</h3>
          <h4>Build a route with riddles and stations.</h4>
        </div>
        <div style={joinCard}>
          <h3>Join a game</h3>
          <h4>Enter a code shared by a game creator.</h4>
        </div>
      </div>
    </div>
  );
}
