// Build-out lines (one in each half, on the thirds) for the portrait lesson
// boards. Shared by the student board (ScenarioBoard), the author's static board
// (AuthorBoard) and the author's Scenario/Game field preview (FormationPreview),
// so every view draws them in exactly the same place as the live engine
// (THIRD_1_Y / THIRD_2_Y = depth 1/3 and 2/3).
import { LAB_PITCH } from "@/types/lessons";
import { labToScreen, VIEW_W } from "./boardTransform";

export function BuildOutLines() {
  const PW = LAB_PITCH.w;
  return (
    <g pointerEvents="none">
      {[PW / 3, (PW * 2) / 3].map((lx) => {
        const sy = labToScreen(lx, 0).sy;
        return (
          <g key={lx}>
            <line x1={6} y1={sy} x2={VIEW_W - 6} y2={sy} stroke="#FFD166" strokeWidth={4} strokeDasharray="14 9" />
            <text x={VIEW_W - 14} y={sy + 22} textAnchor="end" fontSize={15} fontWeight={800} fill="#FFD166"
              style={{ paintOrder: "stroke", stroke: "rgba(0,0,0,.45)", strokeWidth: 3 }}>BUILD-OUT LINE</text>
          </g>
        );
      })}
    </g>
  );
}
