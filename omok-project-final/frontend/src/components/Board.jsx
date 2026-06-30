// frontend/src/components/Board.jsx
import React, { useMemo } from "react";
import "./Board.css";

function Board({ boardData = [], onCellClick, ghost = null }) {     //최종수정: ghost = null추가
  const n = boardData.length || 15;

  const hoshi = useMemo(() => {
    if (n === 15) return [[3,3],[3,11],[11,3],[11,11],[7,7]];
    if (n === 19) return [[3,3],[3,9],[3,15],[9,3],[9,9],[9,15],[15,3],[15,9],[15,15]];
    const c = Math.floor(n/2);
    return [[c,c]];
  }, [n]);

  return (
    <div className="board-wrap">
      <div className="board" style={{ "--n": n }}>
        {boardData.map((row, y) =>
          row.map((cell, x) => {
            const isGhost =         //최종수정:const isGhost추가
              ghost &&
              ghost.x === x &&
              ghost.y === y &&
              cell === 0; // 빈 칸에만 고스트 표시

            return (
              <div
                key={`${x}-${y}`}
                className="cell"
                style={{ gridColumnStart: x + 1, gridRowStart: y + 1 }}
                onClick={() => onCellClick?.(x, y)}
                data-x={x}
                data-y={y}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") onCellClick?.(x, y);
                }}
              >
                {cell === 1 && <div className="stone black" aria-hidden="true" />}
                {cell === 2 && <div className="stone white" aria-hidden="true" />}

                {/* 최종수정: 고스트(반투명 미리보기) 추가 */}   
                {isGhost && (
                  <div
                    className={`stone ${ghost.color === 1 ? "black" : "white"} ghost`}
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })
        )}

        {/* 화점(별점) – 클릭 방해 금지 */}
        {hoshi.map(([x, y]) => (
          <div
            key={`h-${x}-${y}`}
            className="hoshi"
            style={{
              gridColumnStart: x + 1,
              gridRowStart: y + 1,
              pointerEvents: "none",
              zIndex: 0
            }}
            aria-hidden="true"
          />
        ))}
      </div>
    </div>
  );
}

export default React.memo(Board);
