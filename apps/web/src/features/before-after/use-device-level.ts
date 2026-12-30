import { useCallback, useEffect, useRef, useState } from 'react';

export type LevelStatus = 'unavailable' | 'needs-permission' | 'active';

export interface DeviceLevel {
  status: LevelStatus;
  /** Side-to-side tilt in degrees (0 = phone upright and level). */
  roll: number;
  /** Forward/backward tilt in degrees (0 = phone vertical, facing the patient). */
  pitch: number;
  requestPermission: () => Promise<void>;
}

type PermissionApi = { requestPermission?: () => Promise<'granted' | 'denied'> };

const isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
const SMOOTHING = 0.2;

/**
 * Reads the phone's gravity vector (accelerometer) to tell whether the camera is level.
 * Gravity is more stable than orientation angles when the phone is held upright.
 * iOS only exposes motion data after an explicit permission prompt triggered by a tap.
 */
export function useDeviceLevel(enabled: boolean): DeviceLevel {
  const motionApi =
    typeof window !== 'undefined' ? (window.DeviceMotionEvent as unknown as PermissionApi) : undefined;
  const needsPermission = Boolean(motionApi?.requestPermission);
  const [status, setStatus] = useState<LevelStatus>(() =>
    typeof window === 'undefined' || !('DeviceMotionEvent' in window)
      ? 'unavailable'
      : needsPermission
        ? 'needs-permission'
        : 'active',
  );
  const [values, setValues] = useState({ roll: 0, pitch: 0 });
  const smoothed = useRef({ roll: 0, pitch: 0 });
  const lastUpdate = useRef(0);
  const received = useRef(false);

  useEffect(() => {
    if (!enabled || status !== 'active') return;
    received.current = false;

    const onMotion = (event: DeviceMotionEvent) => {
      const g = event.accelerationIncludingGravity;
      if (g?.x == null || g.y == null || g.z == null) return;
      received.current = true;
      // iOS reports the gravity vector with the opposite sign of Android.
      const sign = isIOS ? -1 : 1;
      const x = g.x * sign;
      const y = g.y * sign;
      const z = g.z * sign;
      const roll = (Math.atan2(x, y) * 180) / Math.PI;
      const pitch = (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI;

      smoothed.current = {
        roll: smoothed.current.roll + (roll - smoothed.current.roll) * SMOOTHING,
        pitch: smoothed.current.pitch + (pitch - smoothed.current.pitch) * SMOOTHING,
      };
      const now = performance.now();
      if (now - lastUpdate.current > 100) {
        lastUpdate.current = now;
        setValues({ ...smoothed.current });
      }
    };

    window.addEventListener('devicemotion', onMotion);
    // Desktops expose the API but never fire events: hide the indicator there.
    const timeout = window.setTimeout(() => !received.current && setStatus('unavailable'), 1500);
    return () => {
      window.removeEventListener('devicemotion', onMotion);
      window.clearTimeout(timeout);
    };
  }, [enabled, status]);

  const requestPermission = useCallback(async () => {
    try {
      const result = await motionApi?.requestPermission?.();
      setStatus(result === 'granted' ? 'active' : 'unavailable');
    } catch {
      setStatus('unavailable');
    }
  }, [motionApi]);

  return { status, roll: values.roll, pitch: values.pitch, requestPermission };
}
