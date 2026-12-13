export async function openPrintablePdf(
  title: string,
  elementId?: string,
): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);

  const target =
    (elementId ? document.getElementById(elementId) : null) ??
    document.querySelector<HTMLElement>("[data-print-content='true']") ??
    document.querySelector<HTMLElement>("main");

  if (!target) throw new Error("Printable content was not found.");

  const canvas = await html2canvas(target, {
    scale: 2,
    useCORS: true,
    backgroundColor: "#ffffff",
    logging: false,
    onclone: (clonedDocument) => {
      clonedDocument
        .querySelectorAll<HTMLElement>(".no-print")
        .forEach((element) => {
          element.style.display = "none";
        });
    },
  });

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 8;
  const usableWidth = pageWidth - margin * 2;
  const usableHeight = pageHeight - margin * 2;
  const imageHeight = (canvas.height * usableWidth) / canvas.width;
  let offset = 0;
  let page = 0;

  while (offset < imageHeight) {
    if (page > 0) pdf.addPage();
    pdf.addImage(
      canvas.toDataURL("image/jpeg", 0.95),
      "JPEG",
      margin,
      margin - offset,
      usableWidth,
      imageHeight,
    );
    offset += usableHeight;
    page += 1;
  }

  const safeTitle =
    title
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 100) || "ERP Document";
  const pdfUrl = pdf.output("bloburl").toString();
  const preview = window.open(pdfUrl, "_blank");
  if (!preview) {
    const link = document.createElement("a");
    link.href = pdfUrl;
    link.download = `${safeTitle}.pdf`;
    link.click();
  }
}
