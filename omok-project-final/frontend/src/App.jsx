import React, { useState } from "react";
import Lobby from "./components/Lobby";
import Game from "./components/Game";
import "./App.css";

function App() {
  const [gameSettings, setGameSettings] = useState(null);

  const handleStartGame = (settings = {}) => {
    const mode = settings.mode;                                                                 //최종수정: mode = settings.mode ?? (gameMode === "pvp" ? (settings.mode || "create") : undefined);변경
    const gameMode = settings.gameMode ?? (mode ? "pvp" : "pvai");                              //최종수정: gameMode = settings.gameMode ?? settings.mode ?? "pvai";변경
    const aiDifficulty = String(settings.aiDifficulty ?? settings.difficulty ?? "초급").trim();
    const gameId = settings.gameId ?? settings.id ?? undefined;                                 //최종수정: joinId > gameId변경
   

    setGameSettings({
      gameMode,
      aiDifficulty,
      mode,
      gameId,
      __raw: settings,
    });
  };

  return (
    <div className="App">
      {!gameSettings ? (
        <Lobby onStartGame={handleStartGame} />
      ) : (
        <Game settings={gameSettings} onGoBack={() => setGameSettings(null)} />// 최종수정: 2번코드에서는 handleGoBackToLobby 라는 별도 함수로 정의하여 넘김.
      )}
    </div>
  );
}

export default App;
