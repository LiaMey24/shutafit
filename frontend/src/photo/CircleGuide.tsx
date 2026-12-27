/** Dims everything outside the circle in which the small avatar is shown. */
export function CircleGuide() {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className="photo-overlay pointer-events-none absolute inset-0 h-full w-full">
      <path fillRule="evenodd" fill="#000" fillOpacity={0.5} d="M0 0H100V100H0ZM1 50a49 49 0 1 0 98 0a49 49 0 1 0 -98 0Z" />
      <circle cx={50} cy={50} r={49} fill="none" stroke="#fff" strokeWidth={0.7} />
    </svg>
  );
}
