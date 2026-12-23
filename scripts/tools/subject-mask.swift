// Foreground (subject) mask with Apple Vision, used once to cut the homepage hero arrangement into layers.
// Usage: swiftc -O scripts/tools/subject-mask.swift -o /tmp/subject-mask && /tmp/subject-mask <image> <out-dir>   (macOS 14+)
import Vision
import CoreImage
import AppKit
let args = CommandLine.arguments, url = URL(fileURLWithPath: args[1]), out = args[2]
let handler = VNImageRequestHandler(url: url)
let req = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([req])
guard let r = req.results?.first else { print("no result"); exit(1) }
print("instances:", r.allInstances.count)
let ctx = CIContext()
for i in r.allInstances {
  let buf = try r.generateScaledMaskForImage(forInstances: IndexSet(integer: i), from: handler)
  let ci = CIImage(cvPixelBuffer: buf)
  let cg = ctx.createCGImage(ci, from: ci.extent)!
  let rep = NSBitmapImageRep(cgImage: cg)
  try rep.representation(using: NSBitmapImageRep.FileType.png, properties: [:])!.write(to: URL(fileURLWithPath: "\(out)/mask-\(i).png"))
}
