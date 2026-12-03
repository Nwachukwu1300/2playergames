package expo.modules.localip

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.net.Inet4Address
import java.net.NetworkInterface

// Every IPv4 address on an interface that is up. expo-network reads only the active network, which is
// missing on a phone running a hotspot with mobile data off.
class LocalIpModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("LocalIp")

    Function("addresses") {
      val found = mutableListOf<Map<String, String>>()
      for (iface in NetworkInterface.getNetworkInterfaces()?.toList().orEmpty()) {
        if (!iface.isUp || iface.isLoopback) continue
        for (addr in iface.inetAddresses.toList()) {
          if (addr is Inet4Address && !addr.isLinkLocalAddress) {
            found.add(mapOf("name" to iface.name, "ip" to (addr.hostAddress ?: continue)))
          }
        }
      }
      return@Function found
    }
  }
}
