// frontend/src/components/Game.jsx
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import axios from "axios";
import Board from "./Board";

// ✅ 고정 엔드포인트
const API_URL = "http://127.0.0.1:8002/api";
const WS_URL  = "ws://127.0.0.1:8002/ws";

function Game({ settings, onGoBack }) {
  const gameMode = settings?.gameMode ?? "pvai";      // "pvai" | "pvp"
  const rawDiff  = settings?.aiDifficulty ?? settings?.difficulty ?? "초급";
  const difficulty = useMemo(() => String(rawDiff || "초급").trim(), [rawDiff]);
  const pvpMode  = settings?.mode;                    // "create" | "join"
  const joinId   = settings?.gameId;

  // ── 공통 상태 ──────────────────────────────────────────────────────────────
  const [gameId, setGameId] = useState(null);
  const [gameState, setGameState] = useState(null);
  const [message, setMessage] = useState("오목 게임을 시작합니다.");
  const [isBusy, setIsBusy]   = useState(false);

  // PvP 전용
  const [socket, setSocket] = useState(null);
  const [playerColor, setPlayerColor] = useState(null); // 1=흑, 2=백
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput]       = useState("");
  const bottomRef = useRef(null);

  // 고스트(미확정) 수
  const [pending, setPending] = useState(null);                                                                              // 최종수정:고스트돌 추가

  // AI 지원
  const [assistUsed, setAssistUsed] = useState(0);                                                                          // 최종수정: ai지원
  const ASSIST_LIMIT = 3;                                                                                                  // 최종수정: ai지원

  // 내 색/차례 헬퍼
  const myColor   = useMemo(() => (gameMode === "pvai" ? 1 : (playerColor ?? 1)), [gameMode, playerColor]);               // 최종수정:내 색 헬퍼 추가
  const isMyTurn  = useMemo(() => ((gameState?.current_turn ?? 1) === myColor), [gameState?.current_turn, myColor]);      // 최종수정:내 차례 헬퍼 추가

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chatMessages]);

  // ── 유틸 ───────────────────────────────────────────────────────────────────이전과 동일
  const normalizeServerMessage = useCallback((msg) => {
    if (!msg) return "";
    return msg.includes("금수") ? "금수입니다! 다른곳에 두세요" : msg;
  }, []);

  const normalizeDifficulty = useCallback((d) => {
    const r = String(d || "").trim().toLowerCase();
    if (["고급", "중급", "hard", "advanced", "pro"].includes(r)) return "고급";
    return "초급";
  }, []);

  const fetchGameState = useCallback(async (id) => {
    if (!id) return;
    const res = await axios.get(`${API_URL}/game/${id}`);
    setGameState(res.data);
    if (res?.data?.message) setMessage(normalizeServerMessage(res.data.message));
  }, [normalizeServerMessage]);

  // ── 초기화: PvAI / PvP(create/join) 분기 ──────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        setIsBusy(true);
        setMessage("게임 준비 중...");
        setPending(null);
        setAssistUsed(0); // 새 판마다 AI 지원 사용횟수 초기화                   최종수정:ai지원 추가

        if (gameMode === "pvai") {
          // PvAI: 새 게임 생성 → 상태 당겨오기
          const r = await axios.post(`${API_URL}/game/new`);
          const newid = r?.data?.id || r?.data?.game_id;                                                                    
          setGameId(newid);
          setPlayerColor(1);
          await fetchGameState(newid);
          setMessage("한 칸을 클릭해 위치를 선택한 뒤 '착수'를 누르세요.");       //최종수정:메시지 변경
          return;                                                           //최종수정: return;추가
        }

        // PvP
        if (pvpMode === "create") {                                         //최종수정:else if (gameMode === "pvp" && pvpMode === "create")에서 변경
          //  방 생성 직후 반드시 상태를 한 번 당겨와서 보드가 보이게 함
          const r = await axios.post(`${API_URL}/game/new`);
          const newid = r?.data?.id || r?.data?.game_id;
          setGameId(newid);
          setPlayerColor(Number(r?.data?.player_color) || 1);               //최종수정:setPlayerColor(1);에서 수정
          await fetchGameState(newid);
          setMessage("방이 생성되었습니다. 상대를 기다리세요.");                  //최종수정: 메시지 변경
          return;                                                           //최종수정: return;추가
        }

        if (pvpMode === "join" && joinId) {                                  //최종수정: else if (gameMode === "pvp" && pvpMode === "join" && joinId)에서 변경
          // 참가 직후에도 즉시 상태를 당겨옴
          setGameId(joinId);                              
          try {
            const j = await axios.post(`${API_URL}/game/${joinId}/join`);
            if (j?.data?.error) {
              setMessage(j.data.error);
            } else {
              setPlayerColor(Number(j?.data?.player_color) || 2);
              await fetchGameState(joinId);
              setMessage("게임에 참가했습니다.");
            }
          } catch {
            setMessage("게임 참가 실패");
          }
        }
      } catch (e) {
        console.error(e);
        setMessage("게임 생성/참가 실패");
      } finally {
        setIsBusy(false);
      }
    })();
  }, [gameMode, pvpMode, joinId, fetchGameState]);

  // ── PvP WebSocket 연결 ────────────────────────────────────────────────────
  useEffect(() => {
    if (gameMode !== "pvp" || !gameId) return;
    const ws = new WebSocket(`${WS_URL}/${gameId}`);

    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data.type === "chat_message") {
          setChatMessages((prev) => [...prev, { sender: data.payload.sender, text: data.payload.message }]);
        } else if (data.type === "game_update") {
          // 서버에서 브로드캐스트를 붙이면 여기로 최신 상태가 들어옴
          setGameState(data.payload);
          if (data.payload?.message) setMessage(normalizeServerMessage(data.payload.message));
          if ((data.payload?.current_turn ?? 1) !== myColor) setPending(null);                            //최종수정: 추가
        } else if (data.type === "system") {
          setMessage(data.payload?.message || "");
          if (data.payload?.player_color != null) setPlayerColor(Number(data.payload.player_color));
        }
      } catch {}
    };

    setSocket(ws);
    return () => ws.close();
  }, [gameMode, gameId, normalizeServerMessage, myColor]);

  // ── 채팅 ───────────────────────────────────────────────────────────────────동일
  const sendChat = () => {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    const text = chatInput.trim();
    if (!text) return;
    socket.send(JSON.stringify({ type: "chat_message", payload: { message: text } }));
    setChatInput("");
  };

  // ── 착수 흐름(고스트 → 확정) ───────────────────────────────────────────────const handleCellClick내용 전부 변경 + 밑으로는 변경점 다수
  const handleCellClick = (x, y) => {
    if (!gameId || !gameState || isBusy) return;
    if (gameState.winner != null || gameState.game_over) return;
    if (!Array.isArray(gameState.board) || gameState.board?.[y]?.[x] !== 0) {
      setMessage("이미 돌이 놓인 자리입니다.");
      return;
    }
    if (!isMyTurn) {
      setMessage("아직 내 차례가 아닙니다.");
      return;
    }
    setPending({ x, y, color: myColor });
    setMessage("선택된 위치입니다. '착수'로 확정하거나 '취소'로 변경하세요.");
  };

 
  const handleConfirmMove = async () => {
    if (!pending || isBusy) return;

    // 확정 직전 빈칸 재확인(상대가 방금 둘 수도 있음)
    if (!Array.isArray(gameState?.board) || gameState.board[pending.y]?.[pending.x] !== 0) {
      setPending(null);
      setMessage("해당 칸에 착수할 수 없습니다. 다시 선택하세요.");
      return;
    }

    try {
      setIsBusy(true);

      if (gameMode === "pvp") {
        // 서버가 수를 반영한 상태를 반환 → 그대로 반영
        try {
          const r = await axios.post(`${API_URL}/game/${gameId}/move`, { x: pending.x, y: pending.y, player: myColor });
          if (r?.data) {
            setGameState(r.data);
            if (r.data?.message) setMessage(normalizeServerMessage(r.data.message));
          } else {
            await fetchGameState(gameId); // 방어
          }
          setPending(null);
        } catch (err) {
          const detail = err?.response?.data?.detail || "";
          setMessage(detail.includes("금수") ? "금수입니다! 다른곳에 두세요" : (detail || "수 두기 실패"));
          await fetchGameState(gameId);
          setPending(null);
        }
        return;
      }

      // PvAI: 내 수 → AI 수
      let afterMe;
      try {
        const r = await axios.post(`${API_URL}/game/${gameId}/move`, { x: pending.x, y: pending.y, player: 1 });
        afterMe = r.data;
        setGameState(afterMe);
        if (r?.data?.message) setMessage(normalizeServerMessage(r.data.message));
        setPending(null);
      } catch (err) {
        const detail = err?.response?.data?.detail || "";
        setMessage(detail.includes("금수") ? "금수입니다! 다른곳에 두세요" : (detail || "수 두기 실패"));
        await fetchGameState(gameId);
        setPending(null);
        return;
      }

      if (afterMe?.winner != null || afterMe?.game_over) {
        setMessage(afterMe.winner === 1 ? "게임 종료! 승자: 흑" : "게임 종료! 승자: 백");
        return;
      }

      setMessage(`AI(${difficulty})가 생각 중입니다...`);
      try {
        const aiRes = await axios.post(
          `${API_URL}/game/${gameId}/ai-move`,
          { difficulty: normalizeDifficulty(difficulty) },
          { timeout: 30000 }
        );
        const afterAI = aiRes.data;
        setGameState(afterAI);
        if (afterAI?.winner != null || afterAI?.game_over) {
          setMessage(afterAI.winner === 1 ? "게임 종료! 승자: 흑" : "게임 종료! 승자: 백");
        } else {
          setMessage("한 칸 클릭해서 '착수'로 확정하세요.");
        }
      } catch (aiErr) {
        console.error("AI 호출 실패:", aiErr);
        setMessage("AI 호출 실패 (내 수는 적용됨)");
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleCancelPending = () => {
    if (isBusy) return;
    setPending(null);
    setMessage("한 칸을 클릭해서 위치를 선택하세요.");
  };

  // ── AI 지원(제안만, 착수는 하지 않음) ───────────────────────────────
  const handleAssistClick = async () => {
    if (!gameId || !gameState) return;
    if (!isMyTurn) {
      setMessage("내 차례가 아닐 때는 AI 지원을 사용할 수 없습니다.");
      return;
    }
    if (assistUsed >= ASSIST_LIMIT) {
      setMessage("AI 지원 횟수를 모두 사용했습니다.");
      return;
    }
    try {
      setIsBusy(true);
      // 백엔드에 /api/game/{id}/assist 가 구현되어 있다면 사용,
      // 없다면 임시로 흑/백에 맞춰 /ai-move 로 제안을 얻어오는 식으로 대체할 수도 있음.
      // 여기서는 예시로 assist 엔드포인트를 호출하도록 작성.
      const res = await axios.post(`${API_URL}/game/${gameId}/assist`, {
        player: myColor, difficulty: normalizeDifficulty(difficulty)
      });
      const { x, y } = res.data || {};
      if (Number.isInteger(x) && Number.isInteger(y)) {
        setPending({ x, y, color: myColor }); // 제안 위치를 고스트로 표시
        setAssistUsed((n) => Math.min(ASSIST_LIMIT, n + 1));
        setMessage(`AI 추천 수입니다. 마음에 들면 '착수'로 확정하세요.`);
      } else {
        setMessage("AI가 추천을 만들지 못했어요.");
      }
    } catch (e) {
      console.error(e);
      setMessage("AI 지원 호출 실패");
    } finally {
      setIsBusy(false);
    }
  };

  // ── 표시용 텍스트 ─────────────────────────────────────────────────────────
  const statusText = useMemo(() => {
    if (!gameState) return "로딩 중...";
    if (gameState.winner != null || gameState.game_over) {
      const w = (gameState.winner ?? (gameState.game_over ? gameState.winner : null));
      if (w == null) return "게임 종료!";
      return `게임 종료! 승자: ${w === 1 ? "흑" : "백"}`;
    }
    const who = (gameState.current_turn ?? 1) === 1 ? "흑" : "백";
    return `${who} 차례`;
  }, [gameState]);

  // ── 렌더 ───────────────────────────────────────────────────────────────────
  return (
    <div className="page">
      <h1 style={{ textAlign: "center" }}>
        리액트 렌주룰 오목 - {gameMode === "pvai" ? `${difficulty} 모드` : "PvP"}
      </h1>

      {/* 게임 ID / 내 돌 안내 */}
      {gameId && (
        <p style={{ textAlign: "center", marginTop: 4 }}>
          게임 ID: {gameId} / 내 돌: {
            gameMode === "pvp"
              ? (playerColor == null ? "배정중…" : (playerColor === 1 ? "흑" : "백"))
              : "흑 (AI: 백)"
          }
        </p>
      )}
      
      {/* 상태/안내 메시지 */}
      <div className="game-info" style={{ marginBottom: 8, textAlign: "center" }}>
        {statusText}
      </div>
      <div className="game-message" style={{ marginBottom: 8, color: "#666", textAlign: "center", minHeight: 22 }}>
        {message}
      </div>

      <div className={`game-layout ${gameMode === "pvai" ? "single" : ""}`}>
        {/* 왼쪽: 보드 + 버튼 */}
        <div className="board-col">
          {gameState ? (
            <Board boardData={gameState.board} onCellClick={handleCellClick} ghost={pending}/>
          ) : (
            <div className="board-wrap" style={{ padding: '12px' }}>
              <div className="board" style={{ "--n": 15 }} />
            </div>
          )}
          {/* 버튼들 ... */}
          <div className="actions-row">
            {/* AI 지원 버튼 (횟수 표시) */}
            <button
              className="action-btn"
              onClick={handleAssistClick}
              disabled={isBusy || !isMyTurn || assistUsed >= ASSIST_LIMIT || !gameState}
              title={!isMyTurn ? "내 차례가 아닙니다." : ""}
            >
              AI 지원 ({assistUsed}/{ASSIST_LIMIT})
            </button>

            <button className="action-btn" onClick={() => window.location.reload()} disabled={isBusy}>
              재시작
            </button>
            <button className="action-btn" onClick={handleConfirmMove} disabled={isBusy || !pending || !isMyTurn}>
              착수
            </button>
            <button className="action-btn" onClick={handleCancelPending} disabled={isBusy || !pending}>
              취소
            </button>
            <button className="action-btn" onClick={onGoBack} disabled={isBusy}>
              로비로 돌아가기
            </button>
          </div>
        </div>

        {/* 오른쪽: 채팅 (PvP에서만 노출) */}
        {gameMode === "pvp" && (
          <div className="chat-col">
            <div className="chat-container">
              <div className="messages">
                {chatMessages.map((m, i) => (
                  <div key={i} className="message">
                    <strong>{m.sender}:</strong> {m.text}
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>
              <div className="chat-input">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && sendChat()}
                  placeholder="메시지 입력..."
                />
                <button onClick={sendChat}>전송</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default Game;
