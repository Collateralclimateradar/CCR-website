/** A sitting eider on a stitched patch. */
export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg class="mark" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="13" fill="#2f7a63" />
      <rect x="4.5" y="4.5" width="39" height="39" rx="9" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.4" stroke-dasharray="3.4 2.6" />
      <path d="M10 25.5c0 6 5.2 10 13.4 10 8.600 0 14.600-4.200 14.600-10.700 0-2-.5-3.500-1.400-5-.8 2.600-3 4.200-6.600 4.200-3.700 0-6.200-1-7.400-2.600.7-1.200 1.100-2.400 1.100-3.900 0-3.700-2.700-6.200-6.200-6.200-3.300 0-5.700 2-6.300 5L7.600 19.700c-.7.600-.4 1.500.5 1.600l5 .4C11 22.600 10 23.900 10 25.500Z" fill="#f4f6ee" />
      <path d="M13.200 14.800c1-2.200 3-3.500 5.300-3.500 2.700 0 4.800 1.500 5.600 3.800-1.700 1-3.700 1.500-5.800 1.500-1.900 0-3.700-.600-5.100-1.800Z" fill="#17252b" />
    </svg>
  );
}
