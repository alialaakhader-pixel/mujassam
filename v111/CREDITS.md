# Credits / licences — Lite3D Pro v109
No third-party code is vendored in this package. Algorithms implemented
from their papers/descriptions, own code:
- Exact Euclidean distance transform: Felzenszwalb & Huttenlocher (2012).
- Surface nets: Gibson, "Constrained Elastic Surface Nets" (1998);
  cf. mikolalysenko/isosurface (MIT) for the JS lineage.
- Taubin smoothing: Taubin (1995). Visual hull: Laurentini (1994).
- Mesh repair steps follow classical trimesh (MIT) / MeshLab practice.
Full open-source landscape, licences and links: KNOWLEDGE.md.

- Space carving: Kutulakos & Seitz, "A Theory of Shape by Space Carving" (2000) — algorithm implemented from the paper, no code copied.
- Photo-order check, mesh simplification, occlusion-aware texturing: own implementations informed by jsfeat (MIT), meshoptimizer (MIT) and OpenMVS/Meshroom texturing practice (learn-from only); no external code copied.
