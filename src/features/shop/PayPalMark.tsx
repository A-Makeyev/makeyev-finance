/**
 * The PayPal wordmark, drawn with text rather than shipped as an image.
 *
 * The shop does not bundle the PayPal SDK: the buyer is redirected to PayPal's
 * own hosted page, so the only thing needed here is the recognizable label on
 * our button. Colour and weight match PayPal's brand treatment.
 */
export function PayPalMark() {
  return (
    <span className="text-[15px] font-bold italic tracking-tight" aria-hidden>
      <span className="text-[#003087]">Pay</span>
      <span className="text-[#009cde]">Pal</span>
    </span>
  )
}
