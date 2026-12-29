# person path: open threads (as of build 134)

- The rendered mesh IS personFromBase's output (33424 tris = base.obj triangulated 32192 + skirt 1232).
  The skirt cone renders. The hair shell does not.
- Both the hair shell and the head band in the atlas are skin-coloured because the head crop
  in personPhotoAtlas draws nothing: the atlas left half is a flat skin colour everywhere.
  Prime suspect: `p.canvas` (the `mc` passed in) is NOT the full w x h photo canvas, so the
  source rect (x0,y0,bw,bhCut) lands outside it. Fix: pass the original photo canvas (or the
  same canvas the mask belongs to) and re-check with:
    window.__personAtlas.getContext("2d").getImageData(120,10,1,1).data
  It must be hair-dark at the top rows and skin lower down.
- Then: hair shell radius (hMax*1.18 around cy = hTop - rad*0.55) needs a visual check.
- The torn patch at the left hip is the body poking through the skirt's top rim: yTop 0.60H
  with rTop = max(0.10H, hipR*1.08) where hipR = max(hipW,waistW)*0.56. Lower yTop to ~0.64H
  and size rTop just outside the waist, or add a waistband ring.
- Smart model: no WebGPU anywhere in the cloud browser (configs a, b, h; even
  forceFallbackAdapter). Verified the model itself offline in python (onnxruntime CPU):
  triplane + decoder + MC produce a real human shape; +Z is up in TripoSR's frame (JS fixed
  in build 130). /tmp scripts were lost on sandbox restart; rebuild them from the JS.
