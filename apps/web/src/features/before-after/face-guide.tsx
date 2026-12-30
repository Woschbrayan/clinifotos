import { PhotoAngle } from '@clinifotos/shared';
import { cn } from '@/lib/utils';

/**
 * Framing guides drawn on a 400×500 canvas (same 4:5 ratio as the photo frame).
 * The dashed horizontal lines mark the facial thirds (hairline, brows, nose base, chin),
 * so every photo of the series keeps the face at the same size and position.
 */

const THIRDS = [
  { y: 92, label: 'Linha do cabelo' },
  { y: 185, label: 'Sobrancelhas' },
  { y: 278, label: 'Base do nariz' },
  { y: 372, label: 'Queixo' },
];

export const GUIDE_TIPS: Record<PhotoAngle, string> = {
  FRONTAL:
    'Rosto de frente, olhando para a câmera. Centralize o nariz na linha vertical e o queixo na linha inferior.',
  OBLIQUE_LEFT: 'Lado esquerdo do rosto a 45°. A ponta do nariz deve tocar o contorno da bochecha.',
  OBLIQUE_RIGHT: 'Lado direito do rosto a 45°. A ponta do nariz deve tocar o contorno da bochecha.',
  PROFILE_LEFT: 'Perfil esquerdo a 90°. Orelha no marcador e linha dos olhos na horizontal.',
  PROFILE_RIGHT: 'Perfil direito a 90°. Orelha no marcador e linha dos olhos na horizontal.',
  DETAIL: 'Enquadre a área tratada no centro do quadro, sempre à mesma distância.',
  OTHER: 'Use a grade para manter o mesmo enquadramento entre as fotos.',
};

function Frontal() {
  return (
    <>
      <ellipse cx="200" cy="232" rx="108" ry="142" />
      <path d="M85 500c10-62 50-96 115-96s105 34 115 96" />
      <line x1="200" y1="70" x2="200" y2="400" strokeDasharray="4 6" />
      <ellipse cx="158" cy="205" rx="20" ry="9" />
      <ellipse cx="242" cy="205" rx="20" ry="9" />
      <path d="M182 318q18 10 36 0" />
    </>
  );
}

function Oblique({ mirror }: { mirror: boolean }) {
  return (
    <g transform={mirror ? 'translate(400 0) scale(-1 1)' : undefined}>
      <path d="M200 90c-70 0-105 60-105 135 0 80 45 148 105 148 40 0 70-30 88-70l20-50-20-12c4-70-28-151-88-151z" />
      <path d="M90 500c12-60 52-94 115-94s95 30 105 94" />
      <path d="M232 92c-10 90-6 190 6 280" strokeDasharray="4 6" />
      <ellipse cx="170" cy="205" rx="17" ry="8" />
      <ellipse cx="246" cy="205" rx="13" ry="7" />
      <circle cx="122" cy="240" r="14" />
    </g>
  );
}

function Profile({ mirror }: { mirror: boolean }) {
  return (
    <g transform={mirror ? 'translate(400 0) scale(-1 1)' : undefined}>
      <path d="M150 95c70-20 128 20 132 90l2 30 28 52-24 10 6 26-8 10 4 28c-6 22-36 26-66 26-20 0-30 8-34 36H120c4-40-2-70-20-100-26-44-26-108 4-150 12-20 26-52 46-58z" />
      <path d="M95 500c8-40 25-62 50-72" />
      <circle cx="162" cy="230" r="17" />
      <line x1="60" y1="205" x2="340" y2="205" strokeDasharray="4 6" />
    </g>
  );
}

function Detail() {
  return (
    <>
      <rect x="90" y="140" width="220" height="220" rx="24" />
      <line x1="200" y1="120" x2="200" y2="380" strokeDasharray="4 6" />
      <line x1="70" y1="250" x2="330" y2="250" strokeDasharray="4 6" />
    </>
  );
}

export function FaceGuide({ angle, className }: { angle: PhotoAngle; className?: string }) {
  const showThirds = angle === 'FRONTAL' || angle === 'OBLIQUE_LEFT' || angle === 'OBLIQUE_RIGHT';
  return (
    <svg
      viewBox="0 0 400 500"
      preserveAspectRatio="none"
      className={cn('pointer-events-none absolute inset-0 size-full', className)}
      aria-hidden
    >
      {/* Rule-of-thirds grid */}
      <g stroke="white" strokeOpacity="0.22" strokeWidth="1">
        <line x1="133" y1="0" x2="133" y2="500" />
        <line x1="267" y1="0" x2="267" y2="500" />
        <line x1="0" y1="167" x2="400" y2="167" />
        <line x1="0" y1="333" x2="400" y2="333" />
      </g>

      {showThirds &&
        THIRDS.map(({ y, label }) => (
          <g key={y}>
            <line x1="40" y1={y} x2="360" y2={y} stroke="#b996f8" strokeWidth="1.5" strokeDasharray="6 6" />
            <text
              x="362"
              y={y - 4}
              fill="white"
              fillOpacity="0.85"
              fontSize="10"
              textAnchor="end"
              fontFamily="Outfit, sans-serif"
            >
              {label}
            </text>
          </g>
        ))}

      <g
        fill="none"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ filter: 'drop-shadow(0 0 2px rgb(15 2 45 / 0.7))' }}
      >
        {angle === 'FRONTAL' && <Frontal />}
        {/* Paths face right; the left side of the patient's face is shown when they look to the viewer's left. */}
        {angle === 'OBLIQUE_LEFT' && <Oblique mirror />}
        {angle === 'OBLIQUE_RIGHT' && <Oblique mirror={false} />}
        {angle === 'PROFILE_LEFT' && <Profile mirror />}
        {angle === 'PROFILE_RIGHT' && <Profile mirror={false} />}
        {(angle === 'DETAIL' || angle === 'OTHER') && <Detail />}
      </g>
    </svg>
  );
}
