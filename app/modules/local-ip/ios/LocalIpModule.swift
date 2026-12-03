import ExpoModulesCore

// Every IPv4 address on an interface that is up. expo-network only reads `en*`, so it misses this phone's own hotspot (`bridge100`).
public class LocalIpModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LocalIp")

    Function("addresses") { () -> [[String: String]] in
      var found: [[String: String]] = []
      var first: UnsafeMutablePointer<ifaddrs>?
      guard getifaddrs(&first) == 0, let start = first else { return found }
      defer { freeifaddrs(first) }
      for ptr in sequence(first: start, next: { $0.pointee.ifa_next }) {
        let a = ptr.pointee
        guard let addr = a.ifa_addr, addr.pointee.sa_family == UInt8(AF_INET),
              (a.ifa_flags & UInt32(IFF_UP)) != 0, (a.ifa_flags & UInt32(IFF_LOOPBACK)) == 0 else { continue }
        var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
        guard getnameinfo(addr, socklen_t(addr.pointee.sa_len), &host, socklen_t(host.count), nil, 0, NI_NUMERICHOST) == 0 else { continue }
        let ip = String(cString: host)
        if ip.hasPrefix("169.254.") { continue } // link-local, e.g. the USB cable to the Mac
        found.append(["name": String(cString: a.ifa_name), "ip": ip])
      }
      return found
    }
  }
}
