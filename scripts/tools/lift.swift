import Foundation
import Vision
import CoreImage
import ImageIO
import UniformTypeIdentifiers
// usage: lift outDir file...
let args = CommandLine.arguments
let out = args[1]
let ctx = CIContext()
for f in args[2...] {
  let url = URL(fileURLWithPath: f)
  let name = url.deletingPathExtension().lastPathComponent
  let h = VNImageRequestHandler(url: url)
  let r = VNGenerateForegroundInstanceMaskRequest()
  do {
    try h.perform([r])
    guard let o = r.results?.first else { print(name, "none"); continue }
    print(name, "instances", o.allInstances.count)
    var sets: [(String, IndexSet)] = [("all", o.allInstances)]
    if o.allInstances.count > 1 { for i in o.allInstances { sets.append(("\(i)", IndexSet(integer: i))) } }
    for (tag, set) in sets {
      let buf = try o.generateMaskedImage(ofInstances: set, from: h, croppedToInstancesExtent: true)
      let ci = CIImage(cvPixelBuffer: buf)
      try ctx.writePNGRepresentation(of: ci, to: URL(fileURLWithPath: "\(out)/\(name)-\(tag).png"), format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
      print("  ", tag, Int(ci.extent.width), Int(ci.extent.height))
    }
  } catch { print(name, "error", error.localizedDescription) }
}
