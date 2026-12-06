// The WebGL leaf, contact halo and DOM topic ring all use this scroll cue.
export const leafCue = {
  release: .045, contact: .216, open: .378, landX: .36, landY: -2.26, tilt: 2.85
};
export function worldHalfHeight(aspect) {
  return Math.max(3.1,2.92/aspect);
}
