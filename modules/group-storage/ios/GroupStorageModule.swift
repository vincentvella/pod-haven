import ExpoModulesCore
import UIKit

public class GroupStorageModule: Module {
  public func definition() -> ModuleDefinition {
    Name("GroupStorage")

    AsyncFunction("downloadToGroup") { (url: URL, filename: String, promise: Promise) in
      guard let groupId = Bundle.main.object(forInfoDictionaryKey: "ExpoWidgetsAppGroupIdentifier") as? String,
            let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: groupId) else {
        promise.reject("ERR_GROUP_UNAVAILABLE", "App group container not found.")
        return
      }

      let destination = container.appendingPathComponent(filename)

      let task = URLSession.shared.dataTask(with: url) { data, _, error in
        if let error = error {
          promise.reject("ERR_DOWNLOAD", error.localizedDescription)
          return
        }
        guard let data = data, let image = UIImage(data: data) else {
          promise.reject("ERR_DOWNLOAD", "Could not decode image")
          return
        }

        // Downscale to 180pt longest side so WidgetKit/Dynamic Island can
        // render it cheaply. UIKit's image serialization to the system
        // rendering process has a hard budget that large podcast artwork
        // (600×600+) blows past, producing a blank placeholder.
        let maxDimension: CGFloat = 180
        let scale = min(maxDimension / image.size.width, maxDimension / image.size.height, 1)
        let size = CGSize(width: image.size.width * scale, height: image.size.height * scale)
        let renderer = UIGraphicsImageRenderer(size: size)
        let resized = renderer.image { _ in image.draw(in: CGRect(origin: .zero, size: size)) }
        guard let jpeg = resized.jpegData(compressionQuality: 0.85) else {
          promise.reject("ERR_ENCODE", "Could not encode JPEG")
          return
        }

        do {
          try jpeg.write(to: destination, options: .atomic)
          promise.resolve(destination.absoluteString)
        } catch {
          promise.reject("ERR_WRITE", error.localizedDescription)
        }
      }
      task.resume()
    }

    AsyncFunction("groupPath") { (filename: String) -> String? in
      guard let groupId = Bundle.main.object(forInfoDictionaryKey: "ExpoWidgetsAppGroupIdentifier") as? String,
            let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: groupId) else {
        return nil
      }
      return container.appendingPathComponent(filename).absoluteString
    }
  }
}
