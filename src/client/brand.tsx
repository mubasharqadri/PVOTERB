export function Mark() {
  return (
    <svg
      className="vote-mark"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 90 84"
      fill="none"
      aria-hidden="true"
    >
      <path d="M6 52.5h78v22a5.5 5.5 0 0 1-5.5 5.5h-67A5.5 5.5 0 0 1 6 74.5z" fill="#00583F" />
      <path d="M6 53v-1.4l8.8-16.4c.9-1.7 2.4-2.5 4.5-2.5H71c2 0 3.7.9 4.6 2.6L84 51.6V53z" fill="#009464" />
      <path d="M20 43.7h50" stroke="var(--cutout,#e5f2e8)" strokeWidth="4.4" strokeLinecap="round" />
      <path
        d="m18.2 16.8 37-13.4a4 4 0 0 1 5.1 2.4L73 43.7H24.5l-8.7-21.8a4 4 0 0 1 2.4-5.1Z"
        fill="#007652"
        stroke="var(--cutout,#e5f2e8)"
        strokeLinejoin="round"
        strokeWidth="3.4"
      />
      <path
        d="m32.5 26.4 9.8 5.5 11.1-17"
        stroke="white"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export function Brand({ hero = false }: { hero?: boolean }) {
  return (
    <div className={hero ? 'brand brand-hero' : 'brand'} dir="ltr">
      <Mark />
      <div className="brand-title">
        Paradise <span>VoteRoll</span>
      </div>
    </div>
  );
}
