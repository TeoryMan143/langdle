/** A two-tone flame: `currentColor` outside, the yellow chart token inside. */
function Flame(props: React.ComponentProps<'svg'>) {
  return (
    <svg
      xmlns='http://www.w3.org/2000/svg'
      width='1em'
      height='1em'
      viewBox='0 0 24 24'
      {...props}
    >
      <path
        fill='currentColor'
        stroke='var(--border)'
        strokeWidth='1.5'
        strokeLinejoin='round'
        d='M12 1.5C13 5 18 7.5 18 13.5a6 6 0 0 1-12 0c0-2.6 1.3-4.5 2.8-5.8c-.1 1.8.5 3.2 1.7 3.8C10.2 8 10.4 4.6 12 1.5Z'
      />
      <path
        fill='var(--chart-3)'
        d='M12 11c.6 1.6 2.8 2.6 2.8 5a2.8 2.8 0 0 1-5.6 0c0-1.6 1.2-2.6 1.8-3.5c.1 1 .5 1.5 1 1.6c-.2-1.1 0-2.1 0-3.1Z'
      />
    </svg>
  );
}
export default Flame;
