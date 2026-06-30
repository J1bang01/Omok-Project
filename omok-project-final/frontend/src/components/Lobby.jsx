// frontend/src/components/Lobby.jsx
import React, { useState } from "react";

const NEWS_URL = import.meta?.env?.VITE_NEWS_URL || "https://news.naver.com/";  // 최종수정: 뉴스 URL 환경변수에서 가져오기, 없으면 기본값 

function Lobby({ onStartGame }) {
  const [joinId, setJoinId] = useState("");   // 최종수정: 변수명 joinGameId > joimId

  return (                                    // 최종수정: return안 내용 바뀌었음
    <div className="lobby-screen">
      <div className="lobby-card">
        <h1>리액트 렌주룰 오목</h1>
        <h2>AI 대전 난이도 선택</h2>
        <div className="lobby-buttons">
          <button className="btn" onClick={() => onStartGame({ gameMode:"pvai", aiDifficulty:"초급" })}>AI 대전 (초급)</button>
          <button className="btn" onClick={() => onStartGame({ gameMode:"pvai", aiDifficulty:"고급" })}>AI 대전 (고급)</button>
        </div>

        <h2 style={{marginTop:28}}>PvP 대전</h2>
        <div className="lobby-buttons">
          {/*makeRoom 대신 mode:"create" */}
          <button className="btn" onClick={() => onStartGame({ gameMode:"pvp", mode:"create" })}>방 만들기</button>

          <div className="pvp-row">
            <input className="lobby-input" value={joinId} onChange={e=>setJoinId(e.target.value)} placeholder="게임 ID 입력" />
            {/* mode:"join" + gameId */}
            <button className="btn" style={{width:120}} onClick={() => onStartGame({ gameMode:"pvp", mode:"join", gameId: joinId.trim() })}>방 참가</button>
          </div>                                                         
        </div>
        {/*뉴스분석 버튼*/}                  
        <div className="news-row">                                                             {/*최종수정: 뉴스분석 버튼 추가*/}
          <a className="btn" href={NEWS_URL} target="_blank" rel="noopener noreferrer">
            뉴스분석하러가기
          </a>
        </div>
      </div>                                                                                   {/*최종수정: <style>삭제*/}
    </div>
  );
}
export default Lobby;
