import "server-only";
import QRCode from "qrcode";

/**
 * QR code as an SVG string (black on white, with a quiet border) so any phone camera or scanner can read it,
 * in light and dark mode alike. `text` is the member's secret pass token, never their name or phone.
 */
export function qrSvg(text: string) {
  return QRCode.toString(text, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
}
