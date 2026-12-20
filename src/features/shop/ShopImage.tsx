'use client'

import Image, { type ImageProps } from 'next/image'
import { useEffect, useRef, useState } from 'react'

/**
 * A next/image that fades in once its file has decoded. The image starts hidden
 * in the server markup and is revealed by a transition, so it never paints at
 * full opacity for a frame, dips, and fades back (the flash a load-triggered
 * keyframe produces). A cached image that finishes before hydration is picked
 * up by the ref check below rather than waiting for an onLoad that already ran.
 */
export function ShopImage({
  className,
  onLoad,
  withLoader = false,
  wrapperClassName = 'relative inline-block leading-none',
  ...props
}: ImageProps & { withLoader?: boolean; wrapperClassName?: string }) {
  const [loaded, setLoaded] = useState(false)
  const imageRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    if (imageRef.current?.complete) setLoaded(true)
  }, [])

  const image = (
    <Image
      {...props}
      ref={imageRef}
      onLoad={(event) => {
        setLoaded(true)
        onLoad?.(event)
      }}
      className={`${className ?? ''} shop-img ${loaded ? 'shop-img-loaded' : 'shop-img-loading'}`}
    />
  )

  if (!withLoader) return image

  return (
    <span className={wrapperClassName}>
      {image}
      <span
        aria-hidden="true"
        data-loaded={loaded ? 'true' : undefined}
        className={`shop-skeleton shop-card-skeleton pointer-events-none absolute inset-0 rounded-lg transition-opacity duration-200 motion-reduce:transition-none ${
          loaded ? 'opacity-0' : 'opacity-100'
        }`}
      />
    </span>
  )
}
