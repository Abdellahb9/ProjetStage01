/** `sx` for text that screen readers announce but that takes no space on screen. */
export const visuallyHidden = {
  position: 'absolute',
  // Explicit px: in sx, width/height 1 would mean 100%.
  width: '1px',
  height: '1px',
  p: 0,
  m: '-1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
} as const;
