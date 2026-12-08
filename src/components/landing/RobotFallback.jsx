// Still drawing of the hero robot arm and the drone above it. Shown while three.js loads, and
// instead of the 3D scene when WebGL is missing. Same pose, framing and colours as the 3D scene
// at its start (robotScene.js), so the swap is barely visible.
export default function RobotFallback() {
  return (
    <svg className="ln-robot-svg" viewBox="0 0 600 600" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="ln-fb-blob" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#000" stopOpacity="0.45" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ln-fb-link" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#f4f2ec" />
          <stop offset="1" stopColor="#cfccc4" />
        </linearGradient>
        <linearGradient id="ln-fb-dark" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#4a4e57" />
          <stop offset="1" stopColor="#2a2d33" />
        </linearGradient>
      </defs>
      <g transform="translate(281 475) scale(0.895) translate(-300 -450)">
      <ellipse cx="300" cy="470" rx="300" ry="120" fill="url(#ln-fb-blob)" />
      {/* plate */}
      <ellipse cx="300" cy="462" rx="285" ry="120" className="ln-fb-edge" />
      <ellipse cx="300" cy="450" rx="285" ry="120" className="ln-fb-plate" />
      <ellipse cx="300" cy="450" rx="268" ry="110" fill="none" stroke="#ff6b2b" strokeWidth="3" />
      <ellipse cx="461" cy="432" rx="30" ry="13" fill="#ff8a50" />
      <ellipse cx="283" cy="513" rx="33" ry="16" className="ln-fb-padb" />
      {/* shadow of the arm */}
      <ellipse cx="400" cy="418" rx="95" ry="22" fill="url(#ln-fb-blob)" opacity="0.6" transform="rotate(-10 400 418)" />
      {/* base */}
      <path d="M198 330 L192 405 A62 20 0 0 0 316 405 L298 330 Z" fill="url(#ln-fb-dark)" />
      <ellipse cx="248" cy="330" rx="50" ry="13" fill="#5a5f69" />
      <rect x="208" y="262" width="82" height="68" fill="url(#ln-fb-link)" />
      <ellipse cx="249" cy="330" rx="41" ry="11" fill="#cfccc4" />
      {/* upper arm */}
      <line x1="244" y1="262" x2="300" y2="146" stroke="url(#ln-fb-link)" strokeWidth="64" />
      <circle cx="240" cy="262" r="38" fill="url(#ln-fb-dark)" />
      <path d="M268 236 A38 38 0 0 1 276 276" stroke="#ff6b2b" strokeWidth="5" fill="none" />
      {/* elbow */}
      <line x1="320" y1="120" x2="440" y2="275" stroke="url(#ln-fb-link)" strokeWidth="54" />
      <rect x="296" y="86" width="84" height="60" rx="26" fill="url(#ln-fb-dark)" transform="rotate(16 338 116)" />
      <circle cx="298" cy="144" r="36" fill="url(#ln-fb-dark)" />
      <path d="M330 150 L378 124" stroke="#ff6b2b" strokeWidth="5" />
      {/* wrist and gripper */}
      <circle cx="436" cy="278" r="31" fill="url(#ln-fb-dark)" />
      <path d="M462 256 A34 34 0 0 1 468 296" stroke="#ff6b2b" strokeWidth="5" fill="none" />
      <rect x="418" y="306" width="46" height="18" fill="#e9e6df" />
      <rect x="402" y="322" width="70" height="46" rx="3" fill="url(#ln-fb-dark)" />
      <rect x="416" y="366" width="10" height="20" fill="#e9e6df" />
      <rect x="452" y="366" width="10" height="20" fill="#e9e6df" />
      <path d="M424 372 L456 372 L456 400 L424 400 Z" fill="#ff6b2b" />
      <path d="M424 372 L456 372 L462 366 L430 366 Z" fill="#ff9a66" />
      </g>
      {/* the drone, flying above the arm */}
      <g transform="translate(285 92)">
        <line x1="-58" y1="-6" x2="58" y2="6" stroke="#2b2f36" strokeWidth="6" />
        <line x1="-58" y1="6" x2="58" y2="-6" stroke="#2b2f36" strokeWidth="6" />
        <ellipse cx="-58" cy="-4" rx="26" ry="7" fill="none" stroke="#ff6b2b" strokeWidth="3" />
        <ellipse cx="58" cy="-4" rx="26" ry="7" fill="none" stroke="#ff6b2b" strokeWidth="3" />
        <ellipse cx="-40" cy="-10" rx="22" ry="5" fill="none" stroke="#ff6b2b" strokeWidth="3" />
        <ellipse cx="40" cy="-10" rx="22" ry="5" fill="none" stroke="#ff6b2b" strokeWidth="3" />
        <rect x="-30" y="-10" width="60" height="20" rx="3" fill="#2b2f36" />
        <rect x="-22" y="-16" width="40" height="8" rx="2" fill="#3a404a" />
        <rect x="14" y="-16" width="9" height="8" fill="#ff6b2b" />
        <line x1="-20" y1="18" x2="20" y2="18" stroke="#2b2f36" strokeWidth="3" />
        <line x1="-12" y1="10" x2="-12" y2="18" stroke="#2b2f36" strokeWidth="3" />
        <line x1="12" y1="10" x2="12" y2="18" stroke="#2b2f36" strokeWidth="3" />
      </g>
    </svg>
  );
}
