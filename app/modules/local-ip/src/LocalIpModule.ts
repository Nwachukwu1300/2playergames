import { NativeModule, requireNativeModule } from 'expo';

declare class LocalIpModule extends NativeModule<Record<string, never>> {
  /** Every IPv4 address on an interface that is up, skipping loopback and link-local. */
  addresses(): { name: string; ip: string }[];
}

export default requireNativeModule<LocalIpModule>('LocalIp');
