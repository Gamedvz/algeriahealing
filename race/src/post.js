// Every picture goes straight to the screen: no extra steps.
export class Post {
  constructor(renderer) { this.r = renderer; this.straight = true; this.scale = 1; }
  target() { return null; }
  fit() {}
  draw(scene, camera, seen) { this.r.setRenderTarget(null); this.r.render(scene, camera); seen?.(); }
}
