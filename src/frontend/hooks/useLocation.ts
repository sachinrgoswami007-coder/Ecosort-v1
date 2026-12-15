'use client'
import { useState, useEffect } from 'react'

interface LocationData {
  latitude: number
  longitude: number
}

const DEFAULT_COORDS: LocationData = {
  latitude: 19.2403,
  longitude: 73.1305,
}

export function useLocation() {
  // Start with immediate default coordinates so map/drives render without blocking on GPS
  const [location, setLocation] = useState<LocationData | null>(DEFAULT_COORDS)
  const [loading] = useState(false)
  const [permissionDenied, setPermissionDenied] = useState(false)

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        })
      },
      () => {
        setPermissionDenied(true)
      },
      { enableHighAccuracy: false, timeout: 4000 }
    )
  }, [])

  const setManualLocation = (lat: number, lng: number) => {
    setLocation({ latitude: lat, longitude: lng })
    setPermissionDenied(false)
  }

  return { location, loading, permissionDenied, setManualLocation }
}
