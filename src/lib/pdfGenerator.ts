import { AGENTES_NOMBRE, OBLEA_EMISOR, MANTENIMIENTO_ARIFA, MANTENIMIENTO_ARIFA_LEYENDA, MANTENIMIENTO_OTRA, RESPONSABLE_TECNICO_FICHA } from "./matafuegosConstants";

export const generateMantenimientoPDF = async (ficha: any) => {
    const { default: jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");

    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const W = 297; const ML = 14; const MR = 14; const TW = W - ML - MR;
    const ftNum = String(ficha.numeroFicha).padStart(5, "0");
    const fecStr = ficha.fechaServicio ? new Date(ficha.fechaServicio + "T12:00:00").toLocaleDateString("es-AR") : "-";

    // ── Logo SVG → PNG ──
    let logoPng: string | null = null;
    try {
      const resp = await fetch("/logos/logoFondoTransparente.svg");
      const svgText = await resp.text();
      const blob = new Blob([svgText], { type: "image/svg+xml" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; img.src = url; });
      const c = document.createElement("canvas");
      c.width = img.naturalWidth || 300; c.height = img.naturalHeight || 150;
      c.getContext("2d")!.drawImage(img, 0, 0);
      logoPng = c.toDataURL("image/png");
      URL.revokeObjectURL(url);
    } catch { /* no logo */ }

    // ── Encabezado ──
    const HEADER_H = 28;
    const top = 10;
    pdf.setDrawColor(0, 34, 68);
    pdf.setLineWidth(0.5);
    pdf.rect(ML, top, TW, HEADER_H);

    if (logoPng) pdf.addImage(logoPng, "PNG", ML + 1, top + 1, 28, 24);
    pdf.line(ML + 31, top, ML + 31, top + HEADER_H);

    const rx = W - MR - 60;
    const cx = ML + 31 + (rx - ML - 31) / 2;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(0, 34, 68);
    pdf.text("CERTIFICADO TÉCNICO", cx, top + 9, { align: "center" });
    pdf.text("Mantenimiento de Extintores", cx, top + 16, { align: "center" });
    pdf.setFontSize(15);
    pdf.setTextColor(163, 31, 29);
    pdf.text(`FT-${ftNum}`, cx, top + 24, { align: "center" });

    pdf.line(rx, top, rx, top + HEADER_H);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.setTextColor(0);
    pdf.text("Fecha Serv.:", rx + 2, top + 7);
    pdf.text("Taller:", rx + 2, top + 14);
    pdf.text("Técnico:", rx + 2, top + 21);
    pdf.setFont("helvetica", "normal");
    pdf.text(fecStr, rx + 22, top + 7);
    pdf.text(ficha.tallerNombre || "ARIFA - Taller Central", rx + 22, top + 14);
    pdf.text(ficha.tecnicoNombre || "-", rx + 22, top + 21);

    let y = top + HEADER_H + 6;

    // ── Datos cliente (2 columnas para aprovechar el ancho landscape) ──
    autoTable(pdf, {
      startY: y,
      margin: { left: ML, right: MR },
      body: [
        [
          { content: "CLIENTE:", styles: { fontStyle: "bold", cellWidth: 30 } },
          { content: ficha.clienteNombre || "-", styles: { cellWidth: 80 } },
          { content: "DNI/CUIT:", styles: { fontStyle: "bold", cellWidth: 25 } },
          ficha.dniCuit || "-",
        ],
        [
          { content: "EMPRESA:", styles: { fontStyle: "bold" } },
          ficha.clienteEmpresa || "-",
          { content: "TELÉFONO:", styles: { fontStyle: "bold" } },
          ficha.telefono || "-",
        ],
        [
          { content: "DOMICILIO:", styles: { fontStyle: "bold" } },
          { content: ficha.domicilio || "-", colSpan: 3 },
        ],
        [
          { content: "RECIBIDO POR:", styles: { fontStyle: "bold" } },
          { content: ficha.quienRecibe || "-", colSpan: 3 },
        ],
      ],
      styles: { fontSize: 8, cellPadding: 2 },
      tableLineColor: [0, 34, 68],
      tableLineWidth: 0.2,
    });
    y = (pdf as any).lastAutoTable.finalY + 6;

    // ── Título tabla ──
    pdf.setFillColor(0, 34, 68);
    pdf.rect(ML, y, TW, 7, "F");
    pdf.setFontSize(8);
    pdf.setTextColor(255);
    pdf.text("REGISTRO DE EXTINTORES", ML + 3, y + 5);
    y += 7;

    // ── Tabla principal ──
    autoTable(pdf, {
      startY: y,
      margin: { left: ML, right: MR },
      head: [[
        "Nº",
        "Sector",
        "Tipo",
        "Base",
        "Cap. (Kg/L)",
        "Marca / Nº Fab.",
        "Nº Tarjeta",
        "Año Fab.",
        "Fecha PH",
        "Fec. Mant.",
        "Vence Mant.",
        "Estado",
        "Mant. Por",
      ]],
      body: ficha.items.map((item: any, idx: number) => {
        const marcaDisplay = item.marca === "Otro" ? (item.marcaOtro || "-") : (item.marca || "-");
        const mantPor = item.mantenimientoPor === MANTENIMIENTO_OTRA ? (item.empresaMantenimiento || "Otra") : MANTENIMIENTO_ARIFA;
        const nroFab = item.nroFabricacion || "-";
        const fechaPH = item.ultimaPH ? new Date(item.ultimaPH + "T12:00:00").toLocaleDateString("es-AR") : "-";
        const venceMant = item.vencimientoCarga
          ? item.vencimientoCarga.split("-").reverse().join("/")
          : "-";
        return [
          idx + 1,
          item.sector || "-",
          item.agente || "-",
          item.base || "-",
          item.capacidad || "-",
          `${marcaDisplay} / ${nroFab}`,
          item.nroTarjeta || "-",
          item.anioFab || "-",
          fechaPH,
          fecStr,
          venceMant,
          (item.estadoCilindro || "-").toUpperCase(),
          mantPor,
        ];
      }),
      theme: "grid",
      headStyles: { fillColor: [0, 34, 68], fontSize: 8, halign: "center" },
      bodyStyles: { fontSize: 8 },
      columnStyles: {
        0: { cellWidth: 10, halign: "center" },
        7: { halign: "center", cellWidth: 15 },
        8: { halign: "center" },
        9: { halign: "center" },
        10: { halign: "center" },
        11: { halign: "center", cellWidth: 22 },
        12: { halign: "center", cellWidth: 22 },
      },
      didParseCell: (data: any) => {
        if (data.section === 'body' && data.column.index === 11) {
          if (data.cell.raw === 'APROBADO') {
            data.cell.styles.textColor = [22, 163, 74];
            data.cell.styles.fontStyle = 'bold';
          } else if (data.cell.raw === 'RECHAZADO') {
            data.cell.styles.textColor = [163, 31, 29];
            data.cell.styles.fontStyle = 'bold';
          }
        }
      },
    });

    y = (pdf as any).lastAutoTable.finalY + 10;
    if (y > 165) { pdf.addPage(); y = 20; }

    pdf.setFontSize(7.5);
    pdf.setTextColor(100);
    pdf.setFont("helvetica", "normal");
    pdf.text("Se certifica que los extintores detallados han sido procesados bajo normativas de seguridad vigentes.", ML, y);
    pdf.text("La vigencia de las cargas es de 1 año a partir de la fecha de servicio. Se recomienda control mensual.", ML, y + 5);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(0, 34, 68);
    const empresasMant = Array.from(new Set(ficha.items.map((it: any) =>
      it.mantenimientoPor === MANTENIMIENTO_OTRA ? (it.empresaMantenimiento || "Otra empresa") : MANTENIMIENTO_ARIFA)));
    const textoEmpresa = empresasMant.length === 1
      ? `EMPRESA QUE REALIZÓ EL MANTENIMIENTO ANUAL DE EXTINTORES SEGÚN NORMA IRAM 3517-2: ${empresasMant[0] === MANTENIMIENTO_ARIFA ? MANTENIMIENTO_ARIFA_LEYENDA : empresasMant[0]}`
      : `MANTENIMIENTO ANUAL DE EXTINTORES SEGÚN NORMA IRAM 3517-2 — VER EMPRESA POR EQUIPO EN LA COLUMNA "MANT. POR"${empresasMant.includes(MANTENIMIENTO_ARIFA) ? ` (ARIFA: FACUNDO GERMAN PEDRAZA - CUIT 20-35108395-7)` : ""}`;
    pdf.text(textoEmpresa, ML, y + 12);

    y += 40;
    if (y > 185) { pdf.addPage(); y = 40; }

    pdf.setTextColor(0);
    pdf.setDrawColor(0);

    // Firma del técnico que hizo el trabajo (si firmó en la app), a la izquierda del responsable técnico.
    if (ficha.firmaTecnico) {
      const cx = W - MR - 115;
      pdf.line(cx - 30, y, cx + 30, y);
      pdf.addImage(ficha.firmaTecnico, "PNG", cx - 25, y - 22, 50, 18);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(9);
      pdf.text("Firma Técnico", cx, y + 5, { align: "center" });
      if (ficha.tecnicoNombre) {
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(8);
        pdf.text(String(ficha.tecnicoNombre), cx, y + 9.5, { align: "center" });
      }
    }

    // Responsable técnico: firma fija del Ing. Zamora en todas las fichas.
    const rt = RESPONSABLE_TECNICO_FICHA;
    const cxRt = W - MR - 35;
    pdf.line(cxRt - 30, y, cxRt + 30, y);
    const firmaRt = await cargarImagen(rt.firma);
    if (firmaRt) {
      const fw = Math.min(55, 22 * firmaRt.ratio);
      const fh = fw / firmaRt.ratio;
      pdf.addImage(firmaRt.dataUrl, "PNG", cxRt - fw / 2, y - fh - 1, fw, fh);
    }
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.text(rt.nombre, cxRt, y + 5, { align: "center" });
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text(`${rt.titulo} - ${rt.matricula}`, cxRt, y + 9.5, { align: "center" });
    pdf.text("Responsable Técnico", cxRt, y + 14, { align: "center" });

    pdf.save(`Certificado_Tecnico_FT${ftNum}.pdf`);
};

export const generateRemitoPDF = async (remito: any) => {
    // ── Remito de Entrega de Materiales (módulo Documentos) ──
    if (remito.items && Array.isArray(remito.items) && !remito.equipos) {
        const { default: jsPDF } = await import("jspdf");
        const { default: autoTable } = await import("jspdf-autotable");
        const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
        const W = 210; const ML = 14; const MR = 14; const TW = W - ML - MR;
        const rmNum = String(remito.numero).padStart(5, "0");
        const fecStr = remito.fecha ? new Date(remito.fecha + "T12:00:00").toLocaleDateString("es-AR") : "-";

        let logoPng: string | null = null;
        try {
            const resp = await fetch("/logos/logoFondoTransparente.svg");
            const svgText = await resp.text();
            const blob = new Blob([svgText], { type: "image/svg+xml" });
            const url = URL.createObjectURL(blob);
            const img = new Image();
            await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; img.src = url; });
            const c = document.createElement("canvas");
            c.width = img.naturalWidth || 300; c.height = img.naturalHeight || 150;
            c.getContext("2d")!.drawImage(img, 0, 0);
            logoPng = c.toDataURL("image/png");
            URL.revokeObjectURL(url);
        } catch { /* no logo */ }

        const HEADER_H = 38; const top = 10;
        pdf.setDrawColor(0, 34, 68); pdf.setLineWidth(0.5);
        pdf.rect(ML, top, TW, HEADER_H);
        if (logoPng) pdf.addImage(logoPng, "PNG", ML + 2, top + 3, 32, 32);
        pdf.line(ML + 37, top, ML + 37, top + HEADER_H);

        const rx = W - MR - 52;
        const cx = ML + 37 + (rx - ML - 37) / 2;
        pdf.setFont("helvetica", "bold"); pdf.setFontSize(12); pdf.setTextColor(0, 34, 68);
        pdf.text("REMITO DE ENTREGA", cx, top + 11, { align: "center" });
        pdf.setFontSize(9); pdf.setFont("helvetica", "normal"); pdf.setTextColor(80, 80, 80);
        pdf.text("ARIFA - Servicios de Protección contra Incendios", cx, top + 19, { align: "center" });
        pdf.setFont("helvetica", "bold"); pdf.setFontSize(16); pdf.setTextColor(163, 31, 29);
        pdf.text(`RM-${rmNum}`, cx, top + 31, { align: "center" });

        pdf.line(rx, top, rx, top + HEADER_H);
        pdf.setFont("helvetica", "bold"); pdf.setFontSize(7.5); pdf.setTextColor(0);
        pdf.text("Fecha:", rx + 2, top + 10);
        pdf.text("Emitido por:", rx + 2, top + 22);
        pdf.text("Receptor:", rx + 2, top + 34);
        pdf.setFont("helvetica", "normal"); pdf.setFontSize(7.5);
        pdf.text(fecStr, rx + 28, top + 10);
        pdf.text(remito.creadoPorNombre || "ARIFA", rx + 28, top + 22);
        pdf.text(remito.nombreReceptor || "-", rx + 28, top + 34);

        let y = top + HEADER_H + 8;

        pdf.setFillColor(0, 34, 68); pdf.rect(ML, y, TW, 7, "F");
        pdf.setFontSize(8); pdf.setFont("helvetica", "bold"); pdf.setTextColor(255);
        pdf.text("DATOS DEL CLIENTE", ML + 3, y + 5);
        y += 7;

        const empresa = remito.sedeNombre
            ? `${remito.clienteEmpresa || "-"} — Sede: ${remito.sedeNombre}`
            : (remito.clienteEmpresa || "-");

        autoTable(pdf, {
            startY: y, margin: { left: ML, right: MR, bottom: 18 },
            body: [
                [{ content: "RAZÓN SOCIAL / CONTACTO:", styles: { fontStyle: "bold", cellWidth: 55 } }, `${remito.clienteNombre || "-"}${remito.clienteApellido ? " " + remito.clienteApellido : ""}`],
                [{ content: "EMPRESA / SEDE:", styles: { fontStyle: "bold" } }, empresa],
                [{ content: "DNI / CUIT:", styles: { fontStyle: "bold" } }, remito.clienteDniCuit || "-"],
                [{ content: "DIRECCIÓN:", styles: { fontStyle: "bold" } }, remito.clienteDireccion || "-"],
                [{ content: "TELÉFONO:", styles: { fontStyle: "bold" } }, remito.clienteTelefono || "-"],
            ],
            styles: { fontSize: 8.5, cellPadding: 2.5 },
            tableLineColor: [0, 34, 68], tableLineWidth: 0.2,
        });
        y = (pdf as any).lastAutoTable.finalY + 8;

        pdf.setFillColor(0, 34, 68); pdf.rect(ML, y, TW, 7, "F");
        pdf.setFontSize(8); pdf.setFont("helvetica", "bold"); pdf.setTextColor(255);
        pdf.text("MATERIALES / EQUIPOS ENTREGADOS", ML + 3, y + 5);
        y += 7;

        autoTable(pdf, {
            startY: y, margin: { left: ML, right: MR, bottom: 18 },
            head: [["Cant.", "Descripción"]],
            body: (remito.items || []).map((item: any) => [item.cantidad, item.descripcion || "-"]),
            theme: "grid",
            headStyles: { fillColor: [0, 34, 68], fontSize: 8.5, halign: "center" },
            bodyStyles: { fontSize: 9 },
            columnStyles: { 0: { cellWidth: 20, halign: "center" } },
        });
        y = (pdf as any).lastAutoTable.finalY + 8;

        if (remito.descripcionGeneral?.trim()) {
            const noteLines = pdf.splitTextToSize(remito.descripcionGeneral, TW) as string[];
            const lineH = 4.5;
            const pageBottom = 278;

            if (y + 6 + lineH > pageBottom || y > 240) { pdf.addPage(); y = 20; }

            pdf.setFillColor(248, 249, 252); pdf.rect(ML, y, TW, 6, "F");
            pdf.setFont("helvetica", "bold"); pdf.setFontSize(8); pdf.setTextColor(0, 34, 68);
            pdf.text("MOTIVO DE ENTREGA", ML + 3, y + 4);
            y += 8;
            pdf.setFont("helvetica", "normal"); pdf.setFontSize(8.5); pdf.setTextColor(60, 60, 60);
            for (const line of noteLines) {
                if (y + lineH > pageBottom) { pdf.addPage(); y = 20; }
                pdf.text(line, ML, y);
                y += lineH;
            }
            y += 6;
        }

        if (y > 220) { pdf.addPage(); y = 20; }
        const bw = 100; const bx = (W - bw) / 2;
        pdf.setDrawColor(200); pdf.setLineWidth(0.2);
        pdf.rect(bx, y, bw, 45);
        pdf.setFontSize(8); pdf.setTextColor(100);
        pdf.text("FIRMA DEL RECEPTOR", bx + bw / 2, y + 5, { align: "center" });
        if (remito.firmaReceptor) {
            try { pdf.addImage(remito.firmaReceptor, "PNG", bx + 5, y + 8, bw - 10, 26); } catch { /* skip */ }
        }
        pdf.setDrawColor(80); pdf.setLineWidth(0.2);
        pdf.line(bx + 5, y + 37, bx + bw - 5, y + 37);
        pdf.setFontSize(9); pdf.setTextColor(0); pdf.setFont("helvetica", "bold");
        pdf.text((remito.nombreReceptor || "").toUpperCase(), bx + bw / 2, y + 43, { align: "center" });

        const pageCount = pdf.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            pdf.setPage(i);
            const fy = 287;
            pdf.setDrawColor(200); pdf.setLineWidth(0.2); pdf.line(ML, fy - 5, W - MR, fy - 5);
            pdf.setFont("helvetica", "italic"); pdf.setFontSize(7.5); pdf.setTextColor(120);
            pdf.text(`Remito emitido el ${fecStr}.`, ML, fy);
            pdf.text(`Página ${i} de ${pageCount}`, W / 2, fy, { align: "center" });
            pdf.text("ARIFA - Protección contra Incendios", W - MR, fy, { align: "right" });
        }

        pdf.save(`Remito-RM${rmNum}.pdf`);
        return;
    }

    // ── Remito de Movimiento de Inventario (legacy) ──
    const _generateRemitoPDF = async (remito: any) => {
    const { default: jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");

    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const W = 210; const ML = 14; const MR = 14; const TW = W - ML - MR;
    const remNum = String(remito.numero).padStart(5, "0");
    const fecStr = remito.fecha ? new Date(remito.fecha + "T12:00:00").toLocaleDateString("es-AR") : "-";

    // ── Logo SVG → PNG ──
    let logoPng: string | null = null;
    try {
      const resp = await fetch("/logos/logoFondoTransparente.svg");
      const svgText = await resp.text();
      const blob = new Blob([svgText], { type: "image/svg+xml" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; img.src = url; });
      const c = document.createElement("canvas");
      c.width = img.naturalWidth || 300; c.height = img.naturalHeight || 150;
      c.getContext("2d")!.drawImage(img, 0, 0);
      logoPng = c.toDataURL("image/png");
      URL.revokeObjectURL(url);
    } catch { /* no logo */ }

    // ── Encabezado ──
    const HEADER_H = 30;
    const top = 10;
    pdf.setDrawColor(0, 34, 68); pdf.setLineWidth(0.5);
    pdf.rect(ML, top, TW, HEADER_H);

    if (logoPng) pdf.addImage(logoPng, "PNG", ML + 1, top + 2, 30, 26);
    pdf.line(ML + 33, top, ML + 33, top + HEADER_H);

    const rx = W - MR - 48;
    const cx = ML + 33 + (rx - ML - 33) / 2;
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(10); pdf.setTextColor(0, 34, 68);
    pdf.text("REMITO DE MOVIMIENTO", cx, top + 9, { align: "center" });
    pdf.text("Mantenimiento de Extintores", cx, top + 15, { align: "center" });
    pdf.setFontSize(14); pdf.setTextColor(163, 31, 29);
    pdf.text(`R-${remNum}`, cx, top + 24, { align: "center" });

    pdf.line(rx, top, rx, top + HEADER_H);
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(7); pdf.setTextColor(0);
    pdf.text("Fecha:", rx + 2, top + 8);
    pdf.text("Tipo:", rx + 2, top + 15);
    pdf.text("Técnico:", rx + 2, top + 22);
    
    pdf.setFont("helvetica", "normal");
    pdf.text(fecStr, rx + 18, top + 8);
    pdf.text(remito.tipo.toUpperCase(), rx + 18, top + 15);
    pdf.text(remito.tecnicoNombre || "-", rx + 18, top + 22);

    let y = top + HEADER_H + 8;

    autoTable(pdf, {
      startY: y,
      margin: { left: ML, right: MR },
      body: [
        [{ content: "CLIENTE:", styles: { fontStyle: "bold", cellWidth: 40 } }, remito.clienteNombre],
        [{ content: "EMPRESA:", styles: { fontStyle: "bold" } }, (remito.sedeRazonSocial || remito.clienteEmpresa || "-") + (remito.sedeNombre ? ` - SEDE: ${remito.sedeNombre}` : "")],
        [{ content: "DIRECCIÓN:", styles: { fontStyle: "bold" } }, remito.clienteDireccion || "-"],
        [{ content: "TELÉFONO:", styles: { fontStyle: "bold" } }, remito.clienteTelefono || "-"],
      ],
      styles: { fontSize: 9, cellPadding: 3 },
      tableLineColor: [0, 34, 68], tableLineWidth: 0.2,
    });
    y = (pdf as any).lastAutoTable.finalY + 8;

    if (remito.equipos?.length) {
    pdf.setFillColor(0, 34, 68);
    pdf.rect(ML, y, TW, 7, "F");
    pdf.setFontSize(8); pdf.setTextColor(255);
    pdf.text("DETALLE DE EQUIPOS", ML + 3, y + 5);
    y += 7;

    autoTable(pdf, {
      startY: y,
      margin: { left: ML, right: MR },
      head: [["Cant.", "ID / Código", "Agente", "Capac.", "Estado", "Tipo"]],
      body: remito.equipos.map((eq:any) => [
        eq.cantidad || "1",
        eq.id || "-",
        eq.tipo,
        eq.capacidad,
        (eq.estado || "").toUpperCase(),
        eq.esPrestamo ? "EQUIPO DE PRÉSTAMO" : "PROPIO"
      ]),
      headStyles: { fillColor: [0, 34, 68], fontSize: 8 },
      bodyStyles: { fontSize: 8 },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 5 && data.cell.raw === 'EQUIPO DE PRÉSTAMO') {
          data.cell.styles.textColor = [163, 31, 29];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    });
    y = (pdf as any).lastAutoTable.finalY + 15;
    }

    // Otros productos (gabinetes, baldes de arena, etc.)
    if (remito.productos?.length) {
      if (y > 250) { pdf.addPage(); y = 20; }
      pdf.setFillColor(0, 34, 68);
      pdf.rect(ML, y, TW, 7, "F");
      pdf.setFontSize(8); pdf.setTextColor(255);
      pdf.text("OTROS PRODUCTOS", ML + 3, y + 5);
      y += 7;
      autoTable(pdf, {
        startY: y,
        margin: { left: ML, right: MR },
        head: [["Cant.", "Producto"]],
        body: remito.productos.map((p: any) => [String(p.cantidad || 1), p.titulo || "-"]),
        headStyles: { fillColor: [0, 34, 68], fontSize: 8 },
        bodyStyles: { fontSize: 8 },
        columnStyles: { 0: { cellWidth: 20, halign: "center" } },
      });
      y = (pdf as any).lastAutoTable.finalY + 15;
    }

    if (y > 240) { pdf.addPage(); y = 50; }
    
    const bw = 100;
    const bx = (W - bw) / 2;
    pdf.setDrawColor(200); pdf.setLineWidth(0.2);
    pdf.rect(bx, y, bw, 40);
    pdf.setFontSize(8); pdf.setTextColor(100);
    pdf.text("CONFORMIDAD Y RECEPCIÓN DEL CLIENTE", bx + bw/2, y + 5, { align: "center" });

    if (remito.firma) {
      pdf.addImage(remito.firma, "PNG", bx + 5, y + 7, bw - 10, 25);
    }
    
    pdf.setFontSize(10); pdf.setTextColor(0); pdf.setFont("helvetica", "bold");
    pdf.text((remito.aclaracion || "").toUpperCase(), bx + bw/2, y + 36, { align: "center" });

    pdf.save(`Remito-${remito.tipo}-${remNum}.pdf`);
    };
    await _generateRemitoPDF(remito);
};

export const generatePresupuestoPDF = async (pres: any) => {
    const { default: jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");

    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const W = 210; const ML = 14; const MR = 14; const TW = W - ML - MR;
    const presNum = String(pres.numero).padStart(5, "0");
    const fecStr = pres.fecha ? new Date(pres.fecha + "T12:00:00").toLocaleDateString("es-AR") : "-";

    const fmt = (n: number) => n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    // ── Logo SVG → PNG ──
    let logoPng: string | null = null;
    try {
        const resp = await fetch("/logos/logoFondoTransparente.svg");
        const svgText = await resp.text();
        const blob = new Blob([svgText], { type: "image/svg+xml" });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; img.src = url; });
        const c = document.createElement("canvas");
        c.width = img.naturalWidth || 300; c.height = img.naturalHeight || 150;
        c.getContext("2d")!.drawImage(img, 0, 0);
        logoPng = c.toDataURL("image/png");
        URL.revokeObjectURL(url);
    } catch { /* no logo */ }

    // ── Encabezado ──
    const HEADER_H = 32; const top = 10;
    pdf.setDrawColor(0, 34, 68); pdf.setLineWidth(0.5);
    pdf.rect(ML, top, TW, HEADER_H);

    if (logoPng) pdf.addImage(logoPng, "PNG", ML + 2, top + 2, 30, 28);
    pdf.line(ML + 35, top, ML + 35, top + HEADER_H);

    const rx = W - MR - 52;
    const cx = ML + 35 + (rx - ML - 35) / 2;
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(12); pdf.setTextColor(0, 34, 68);
    pdf.text("PRESUPUESTO", cx, top + 10, { align: "center" });
    pdf.setFontSize(9); pdf.setFont("helvetica", "normal"); pdf.setTextColor(80, 80, 80);
    pdf.text("ARIFA - Servicios de Protección contra Incendios", cx, top + 17, { align: "center" });
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(16); pdf.setTextColor(163, 31, 29);
    pdf.text(`P-${presNum}`, cx, top + 27, { align: "center" });

    pdf.line(rx, top, rx, top + HEADER_H);
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(7.5); pdf.setTextColor(0);
    pdf.text("Fecha:", rx + 2, top + 8);
    pdf.text("Validez:", rx + 2, top + 15);
    pdf.text("Estado:", rx + 2, top + 22);
    pdf.text("Emitido por:", rx + 2, top + 29);
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(7.5);
    pdf.text(fecStr, rx + 22, top + 8);
    pdf.text(`${pres.validezDias || 15} días`, rx + 22, top + 15);
    const estadoLabel = pres.estado === "aceptado" ? "ACEPTADO" : pres.estado === "cancelado" ? "CANCELADO" : "PENDIENTE";
    pdf.text(estadoLabel, rx + 22, top + 22);
    pdf.text(pres.creadoPorNombre || "ARIFA", rx + 22, top + 29);

    let y = top + HEADER_H + 8;

    // ── Datos del cliente ──
    pdf.setFillColor(0, 34, 68); pdf.rect(ML, y, TW, 7, "F");
    pdf.setFontSize(8); pdf.setFont("helvetica", "bold"); pdf.setTextColor(255);
    pdf.text("DATOS DEL CLIENTE", ML + 3, y + 5);
    y += 7;

    const empresa = pres.sedeNombre
        ? `${pres.clienteEmpresa || "-"} — Sede: ${pres.sedeNombre}`
        : (pres.clienteEmpresa || "-");

    autoTable(pdf, {
        startY: y, margin: { left: ML, right: MR, bottom: 18 },
        body: [
            [{ content: "RAZÓN SOCIAL / CONTACTO:", styles: { fontStyle: "bold", cellWidth: 55 } }, `${pres.clienteNombre || "-"}${pres.clienteApellido ? " " + pres.clienteApellido : ""}`],
            [{ content: "EMPRESA / SEDE:", styles: { fontStyle: "bold" } }, empresa],
            [{ content: "DNI / CUIT:", styles: { fontStyle: "bold" } }, pres.clienteDniCuit || "-"],
            [{ content: "DIRECCIÓN:", styles: { fontStyle: "bold" } }, pres.clienteDireccion || "-"],
            [{ content: "TELÉFONO:", styles: { fontStyle: "bold" } }, pres.clienteTelefono || "-"],
            [{ content: "EMAIL:", styles: { fontStyle: "bold" } }, pres.clienteEmail || "-"],
        ],
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        tableLineColor: [0, 34, 68], tableLineWidth: 0.2,
    });
    y = (pdf as any).lastAutoTable.finalY + 8;

    // ── Detalle de ítems ──
    pdf.setFillColor(0, 34, 68); pdf.rect(ML, y, TW, 7, "F");
    pdf.setFontSize(8); pdf.setFont("helvetica", "bold"); pdf.setTextColor(255);
    pdf.text("DETALLE DE SERVICIOS / PRODUCTOS", ML + 3, y + 5);
    y += 7;

    autoTable(pdf, {
        startY: y, margin: { left: ML, right: MR, bottom: 18 },
        head: [["Cant.", "Descripción", "P. Unitario", "Subtotal"]],
        body: (pres.items || []).map((item: any) => [
            item.cantidad,
            item.descripcion || "-",
            `$ ${fmt(item.precioUnitario || 0)}`,
            `$ ${fmt(item.subtotal || 0)}`,
        ]),
        theme: "grid",
        headStyles: { fillColor: [0, 34, 68], fontSize: 8.5, halign: "center" },
        bodyStyles: { fontSize: 9 },
        showHead: "everyPage",
        columnStyles: {
            0: { cellWidth: 18, halign: "center" },
            2: { cellWidth: 35, halign: "right" },
            3: { cellWidth: 35, halign: "right" },
        },
    });
    y = (pdf as any).lastAutoTable.finalY + 10;

    // ── Totales ── (si no hay espacio suficiente, nueva página)
    if (y > 225) { pdf.addPage(); y = 20; }

    const totW = 110; const totX = W - MR - totW;

    const addTotalRow = (label: string, value: string, bold = false, colorRed = false) => {
        y += 4;
        pdf.setFont("helvetica", bold ? "bold" : "normal");
        pdf.setFontSize(bold ? 10 : 9);
        if (colorRed) pdf.setTextColor(163, 31, 29); else pdf.setTextColor(0);
        pdf.text(label, totX + 2, y);
        pdf.text(value, W - MR - 2, y, { align: "right" });
        y += bold ? 4 : 3;
    };

    // Línea superior antes del subtotal
    pdf.setDrawColor(200); pdf.setLineWidth(0.2); pdf.line(totX, y, W - MR, y);
    addTotalRow("Subtotal:", `$ ${fmt(pres.subtotal || 0)}`);

    if ((pres.descuentoMonto || 0) > 0) {
        const descLabel = pres.descuentoTipo === "porcentaje"
            ? `Descuento (${pres.descuentoValor}%):`
            : "Descuento:";
        addTotalRow(descLabel, `- $ ${fmt(pres.descuentoMonto || 0)}`);
    }
    if ((pres.impuestoMonto || 0) > 0) {
        const impLabel = pres.impuestoTipo === "porcentaje"
            ? `Impuesto (${pres.impuestoValor}%):`
            : "Impuesto:";
        addTotalRow(impLabel, `+ $ ${fmt(pres.impuestoMonto || 0)}`);
    }

    // Línea gruesa antes del TOTAL
    y += 3;
    pdf.setDrawColor(0, 34, 68); pdf.setLineWidth(0.5); pdf.line(totX, y, W - MR, y);
    addTotalRow("TOTAL:", `$ ${fmt(pres.total || 0)}`, true, true);
    y += 8;

    // ── Notas ──
    if (pres.notas?.trim()) {
        const noteLines = pdf.splitTextToSize(pres.notas, TW) as string[];
        const lineH = 4.5;
        const pageBottom = 278; // safe margin before footer at y=287

        if (y + 6 + lineH > pageBottom || y > 240) { pdf.addPage(); y = 20; }

        pdf.setFillColor(248, 249, 252); pdf.rect(ML, y, TW, 6, "F");
        pdf.setFont("helvetica", "bold"); pdf.setFontSize(8); pdf.setTextColor(0, 34, 68);
        pdf.text("NOTAS / CONDICIONES", ML + 3, y + 4);
        y += 8;

        pdf.setFont("helvetica", "normal"); pdf.setFontSize(8.5); pdf.setTextColor(60, 60, 60);
        for (const line of noteLines) {
            if (y + lineH > pageBottom) { pdf.addPage(); y = 20; }
            pdf.text(line, ML, y);
            y += lineH;
        }
    }

    // ── Pie de página en todas las páginas con paginación ──
    const pageCount = pdf.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i);
        const fy = 287;
        pdf.setDrawColor(200); pdf.setLineWidth(0.2); pdf.line(ML, fy - 5, W - MR, fy - 5);
        pdf.setFont("helvetica", "italic"); pdf.setFontSize(7.5); pdf.setTextColor(120);
        pdf.text(`Este presupuesto tiene validez de ${pres.validezDias || 15} días desde su fecha de emisión.`, ML, fy);
        pdf.text(`Página ${i} de ${pageCount}`, W / 2, fy, { align: "center" });
        pdf.text("ARIFA - Protección contra Incendios", W - MR, fy, { align: "right" });
    }

    pdf.save(`Presupuesto-P${presNum}.pdf`);
};

export const generateReciboPDF = async (recibo: any) => {
    const { default: jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");

    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const W = 210; const ML = 14; const MR = 14; const TW = W - ML - MR;
    const rcNum = String(recibo.numero).padStart(5, "0");
    const fecStr = recibo.fecha ? new Date(recibo.fecha + "T12:00:00").toLocaleDateString("es-AR") : "-";
    const fmt = (n: number) => n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const FORMA_PAGO_LABELS: Record<string, string> = {
        efectivo: "Efectivo",
        transferencia: "Transferencia bancaria",
        cheque: "Cheque",
        tarjeta_credito: "Tarjeta de crédito",
        tarjeta_debito: "Tarjeta de débito",
        otro: "Otro",
    };

    // ── Logo SVG → PNG ──
    let logoPng: string | null = null;
    try {
        const resp = await fetch("/logos/logoFondoTransparente.svg");
        const svgText = await resp.text();
        const blob = new Blob([svgText], { type: "image/svg+xml" });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; img.src = url; });
        const c = document.createElement("canvas");
        c.width = img.naturalWidth || 300; c.height = img.naturalHeight || 150;
        c.getContext("2d")!.drawImage(img, 0, 0);
        logoPng = c.toDataURL("image/png");
        URL.revokeObjectURL(url);
    } catch { /* no logo */ }

    // ── Encabezado ──
    const HEADER_H = 32; const top = 10;
    pdf.setDrawColor(0, 34, 68); pdf.setLineWidth(0.5);
    pdf.rect(ML, top, TW, HEADER_H);

    if (logoPng) pdf.addImage(logoPng, "PNG", ML + 2, top + 2, 30, 28);
    pdf.line(ML + 35, top, ML + 35, top + HEADER_H);

    const rx = W - MR - 52;
    const cx = ML + 35 + (rx - ML - 35) / 2;
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(12); pdf.setTextColor(0, 34, 68);
    pdf.text("RECIBO DE COBRO", cx, top + 10, { align: "center" });
    pdf.setFontSize(9); pdf.setFont("helvetica", "normal"); pdf.setTextColor(80, 80, 80);
    pdf.text("ARIFA - Servicios de Protección contra Incendios", cx, top + 17, { align: "center" });
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(16); pdf.setTextColor(163, 31, 29);
    pdf.text(`RC-${rcNum}`, cx, top + 27, { align: "center" });

    pdf.line(rx, top, rx, top + HEADER_H);
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(7.5); pdf.setTextColor(0);
    pdf.text("Fecha:", rx + 2, top + 9);
    pdf.text("Forma pago:", rx + 2, top + 19);
    pdf.text("Emitido por:", rx + 2, top + 29);
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(7.5);
    pdf.text(fecStr, rx + 26, top + 9);
    pdf.text(FORMA_PAGO_LABELS[recibo.formaPago] || recibo.formaPago || "-", rx + 26, top + 19);
    pdf.text(recibo.creadoPorNombre || "ARIFA", rx + 26, top + 29);

    let y = top + HEADER_H + 8;

    // ── Datos del cliente ──
    pdf.setFillColor(0, 34, 68); pdf.rect(ML, y, TW, 7, "F");
    pdf.setFontSize(8); pdf.setFont("helvetica", "bold"); pdf.setTextColor(255);
    pdf.text("DATOS DEL CLIENTE", ML + 3, y + 5);
    y += 7;

    const empresa = recibo.sedeNombre
        ? `${recibo.clienteEmpresa || "-"} — Sede: ${recibo.sedeNombre}`
        : (recibo.clienteEmpresa || "-");

    autoTable(pdf, {
        startY: y, margin: { left: ML, right: MR, bottom: 18 },
        body: [
            [{ content: "RAZÓN SOCIAL / CONTACTO:", styles: { fontStyle: "bold", cellWidth: 55 } }, `${recibo.clienteNombre || "-"}${recibo.clienteApellido ? " " + recibo.clienteApellido : ""}`],
            [{ content: "EMPRESA / SEDE:", styles: { fontStyle: "bold" } }, empresa],
            [{ content: "DNI / CUIT:", styles: { fontStyle: "bold" } }, recibo.clienteDniCuit || "-"],
            [{ content: "DIRECCIÓN:", styles: { fontStyle: "bold" } }, recibo.clienteDireccion || "-"],
            [{ content: "TELÉFONO:", styles: { fontStyle: "bold" } }, recibo.clienteTelefono || "-"],
            [{ content: "EMAIL:", styles: { fontStyle: "bold" } }, recibo.clienteEmail || "-"],
        ],
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        tableLineColor: [0, 34, 68], tableLineWidth: 0.2,
    });
    y = (pdf as any).lastAutoTable.finalY + 8;

    // ── Detalle del cobro ──
    pdf.setFillColor(0, 34, 68); pdf.rect(ML, y, TW, 7, "F");
    pdf.setFontSize(8); pdf.setFont("helvetica", "bold"); pdf.setTextColor(255);
    pdf.text("DETALLE DEL COBRO", ML + 3, y + 5);
    y += 7;

    autoTable(pdf, {
        startY: y, margin: { left: ML, right: MR, bottom: 18 },
        body: [
            [{ content: "FORMA DE PAGO:", styles: { fontStyle: "bold", cellWidth: 55 } }, FORMA_PAGO_LABELS[recibo.formaPago] || recibo.formaPago || "-"],
            [{ content: "CONCEPTO:", styles: { fontStyle: "bold" } }, recibo.concepto || "-"],
            ...(recibo.observaciones?.trim() ? [[{ content: "OBSERVACIONES:", styles: { fontStyle: "bold" } }, recibo.observaciones]] : []),
        ],
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        tableLineColor: [0, 34, 68], tableLineWidth: 0.2,
    });
    y = (pdf as any).lastAutoTable.finalY + 8;

    // ── Monto recibido ──
    if (y > 220) { pdf.addPage(); y = 20; }
    const totW = 110; const totX = W - MR - totW;
    pdf.setDrawColor(200); pdf.setLineWidth(0.2); pdf.line(totX, y, W - MR, y);
    y += 6;
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(11); pdf.setTextColor(0, 34, 68);
    pdf.text("MONTO RECIBIDO:", totX + 2, y);
    pdf.setFontSize(14); pdf.setTextColor(163, 31, 29);
    pdf.text(`$ ${fmt(recibo.monto || 0)}`, W - MR - 2, y, { align: "right" });
    y += 8;
    pdf.setDrawColor(0, 34, 68); pdf.setLineWidth(0.5); pdf.line(totX, y, W - MR, y);
    y += 16;

    // ── Firma del receptor ──
    if (y > 220) { pdf.addPage(); y = 20; }
    const bw = 100; const bx = (W - bw) / 2;
    pdf.setDrawColor(200); pdf.setLineWidth(0.2);
    pdf.rect(bx, y, bw, 45);
    pdf.setFontSize(8); pdf.setTextColor(100);
    pdf.text("FIRMA DEL RECEPTOR", bx + bw / 2, y + 5, { align: "center" });

    if (recibo.firmaReceptor) {
        try {
            pdf.addImage(recibo.firmaReceptor, "PNG", bx + 5, y + 8, bw - 10, 26);
        } catch { /* skip */ }
    }

    pdf.setDrawColor(80); pdf.setLineWidth(0.2);
    pdf.line(bx + 5, y + 37, bx + bw - 5, y + 37);
    pdf.setFontSize(9); pdf.setTextColor(0); pdf.setFont("helvetica", "bold");
    pdf.text((recibo.nombreReceptor || "").toUpperCase(), bx + bw / 2, y + 43, { align: "center" });
    y += 55;

    // ── Pie de página ──
    const pageCount = pdf.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i);
        const fy = 287;
        pdf.setDrawColor(200); pdf.setLineWidth(0.2); pdf.line(ML, fy - 5, W - MR, fy - 5);
        pdf.setFont("helvetica", "italic"); pdf.setFontSize(7.5); pdf.setTextColor(120);
        pdf.text(`Recibo emitido el ${fecStr}.`, ML, fy);
        pdf.text(`Página ${i} de ${pageCount}`, W / 2, fy, { align: "center" });
        pdf.text("ARIFA - Protección contra Incendios", W - MR, fy, { align: "right" });
    }

    pdf.save(`Recibo-RC${rcNum}.pdf`);
};

export interface EstadoCuentaPdfFila {
    fecha: string;
    tipo: "factura" | "pago" | "ajuste" | "anterior";
    comprobante: string;
    descripcion: string;
    importe: number;
    medioPago?: string;
    saldo: number;
}

export interface EstadoCuentaPdfData {
    clienteNombre: string;
    clienteCuit?: string;
    desde: string; // YYYY-MM-DD o ""
    hasta: string;
    emision: string;
    saldoAnterior: number;
    filas: EstadoCuentaPdfFila[];
    totalFacturado: number;
    totalPagos: number;
    totalAjustes: number;
    saldoFinal: number;
    cantFacturas: number;
    cantPagos: number;
}

// Estado de cuenta calculado a partir de la cuenta corriente del cliente (no de un documento guardado).
// modo "blob" devuelve el PDF para compartirlo; "imprimir" lo abre con el diálogo de impresión.
export const generateEstadoCuentaPDF = async (data: EstadoCuentaPdfData, modo: "descargar" | "imprimir" | "blob" = "descargar"): Promise<Blob | void> => {
    const { default: jsPDF } = await import("jspdf");
    const { default: autoTable } = await import("jspdf-autotable");

    const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const W = 297; const H = 210; const ML = 12; const MR = 12; const TW = W - ML - MR;
    const fmt = (n: number) => "$ " + n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const fFecha = (f: string) => (f ? f.split("-").reverse().join("/") : "");
    const NAVY: [number, number, number] = [0, 34, 68];
    const RED: [number, number, number] = [163, 31, 29];
    const GREEN: [number, number, number] = [21, 128, 61];
    const BLUE: [number, number, number] = [37, 99, 235];

    // ── Logo SVG → PNG ──
    let logoPng: string | null = null;
    try {
        const resp = await fetch("/logos/logoFondoTransparente.svg");
        const svgText = await resp.text();
        const blob = new Blob([svgText], { type: "image/svg+xml" });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; img.src = url; });
        const c = document.createElement("canvas");
        c.width = img.naturalWidth || 300; c.height = img.naturalHeight || 150;
        c.getContext("2d")!.drawImage(img, 0, 0);
        logoPng = c.toDataURL("image/png");
        URL.revokeObjectURL(url);
    } catch { /* no logo */ }

    // ── Encabezado ──
    const top = 10;
    if (logoPng) pdf.addImage(logoPng, "PNG", ML, top, 30, 28);
    const tx = ML + 34;
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(22); pdf.setTextColor(...NAVY);
    pdf.text("ARIFA", tx, top + 10);
    pdf.setFontSize(9.5);
    pdf.text("SEGURIDAD CONTRA INCENDIOS", tx, top + 16);
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(7); pdf.setTextColor(70);
    pdf.text("Higiene y Seguridad Laboral  |  Protección Contra Incendios", tx, top + 21.5);
    pdf.text("Venta, Recarga y Mantenimiento de Extintores  |  Ingeniería y Proyectos", tx, top + 25.5);
    // Barra de colores de la marca
    const barW = 128 / 4;
    ([[0, 97, 170], RED, [34, 139, 34], [218, 165, 32]] as [number, number, number][]).forEach((col, i) => {
        pdf.setFillColor(...col); pdf.rect(ML + i * barW, top + 31, barW, 1.4, "F");
    });

    const rx = 165;
    pdf.setDrawColor(...NAVY); pdf.setLineWidth(0.5); pdf.line(rx - 6, top, rx - 6, top + 32);
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(20); pdf.setTextColor(...NAVY);
    pdf.text("ESTADO DE CUENTA", rx, top + 8);
    pdf.setFillColor(241, 245, 249); pdf.roundedRect(rx, top + 11, W - MR - rx, 22, 2, 2, "F");
    const periodo = data.desde || data.hasta
        ? `${data.desde ? fFecha(data.desde) : "Inicio"}  al  ${data.hasta ? fFecha(data.hasta) : fFecha(data.emision)}`
        : "Todos los movimientos";
    const datos: [string, string][] = [
        ["Cliente:", data.clienteNombre.toUpperCase()],
        ["CUIT:", data.clienteCuit || "-"],
        ["Período:", periodo],
        ["Fecha de emisión:", fFecha(data.emision)],
    ];
    datos.forEach(([k, v], i) => {
        const yy = top + 16 + i * 5;
        pdf.setFont("helvetica", "bold"); pdf.setFontSize(8.5); pdf.setTextColor(...NAVY);
        pdf.text(k, rx + 4, yy);
        pdf.setFont("helvetica", i === 0 ? "bold" : "normal"); pdf.setTextColor(40);
        pdf.text(pdf.splitTextToSize(v, W - MR - rx - 38)[0] as string, rx + 34, yy);
    });

    // ── Movimientos ──
    const TIPO_TXT: Record<string, string> = { factura: "Factura", pago: "Pago", ajuste: "Ajuste", anterior: "" };
    const body = data.filas.map(f => f.tipo === "anterior"
        ? [fFecha(f.fecha), "", "", "Saldo anterior al período", "", "", "", fmt(f.saldo)]
        : [
            fFecha(f.fecha), TIPO_TXT[f.tipo], f.comprobante || "-", f.descripcion || "-",
            f.tipo === "factura" ? fmt(f.importe) : "-",
            f.tipo !== "factura" ? fmt(f.importe) : "-",
            f.tipo === "pago" ? (f.medioPago || "-") : f.tipo === "ajuste" ? "Ajuste" : "-",
            fmt(f.saldo),
        ]);

    autoTable(pdf, {
        startY: top + 40,
        margin: { left: ML, right: MR, bottom: 16 },
        head: [["Fecha", "Tipo", "Comprobante / N°", "Descripción", "Importe Facturado", "Importe Pago", "Medio de Pago", "Saldo Acumulado"]],
        body: body.length ? body : [["", "", "", "Sin movimientos en el período", "", "", "", ""]],
        theme: "grid",
        styles: { fontSize: 8, cellPadding: 2.2, lineColor: [226, 232, 240], lineWidth: 0.2, valign: "middle", textColor: [40, 40, 40] },
        headStyles: { fillColor: NAVY, textColor: 255, fontStyle: "bold", fontSize: 8, halign: "center" },
        columnStyles: {
            0: { cellWidth: 21 },
            1: { cellWidth: 18, fontStyle: "bold" },
            2: { cellWidth: 36 },
            4: { cellWidth: 32, halign: "right" },
            5: { cellWidth: 32, halign: "right" },
            6: { cellWidth: 26, halign: "center" },
            7: { cellWidth: 34, halign: "right", fontStyle: "bold" },
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        didParseCell: (d) => {
            if (d.section !== "body") return;
            const fila = data.filas[d.row.index];
            if (!fila) return;
            if (fila.tipo === "anterior") { d.cell.styles.fontStyle = "italic"; d.cell.styles.textColor = [100, 116, 139]; return; }
            if (d.column.index === 1) d.cell.styles.textColor = fila.tipo === "factura" ? BLUE : fila.tipo === "pago" ? GREEN : [100, 116, 139];
            if (d.column.index === 4 && fila.tipo === "factura") { d.cell.styles.textColor = NAVY; d.cell.styles.fontStyle = "bold"; }
            if (d.column.index === 5 && fila.tipo !== "factura") {
                d.cell.styles.textColor = fila.tipo === "pago" ? GREEN : [100, 116, 139]; d.cell.styles.fontStyle = "bold";
                d.cell.styles.fillColor = fila.tipo === "pago" ? [220, 252, 231] : [241, 245, 249];
            }
            if (d.column.index === 6 && fila.tipo === "pago") d.cell.styles.textColor = GREEN;
        },
    });
    let y = (pdf as any).lastAutoTable.finalY + 8;

    // ── Tarjetas de totales ──
    const cardH = 26;
    if (y + cardH > H - 16) { pdf.addPage(); y = 16; }
    const gap = 5; const cw = (TW - gap * 3) / 4;
    const cards: { titulo: string; valor: string; sub: string; bg: [number, number, number]; fg: [number, number, number] }[] = [
        { titulo: "TOTAL FACTURADO", valor: fmt(data.totalFacturado), sub: `${data.cantFacturas} factura${data.cantFacturas === 1 ? "" : "s"} emitida${data.cantFacturas === 1 ? "" : "s"}`, bg: [219, 234, 254], fg: NAVY },
        { titulo: "TOTAL PAGOS RECIBIDOS", valor: fmt(data.totalPagos), sub: `${data.cantPagos} pago${data.cantPagos === 1 ? "" : "s"} recibido${data.cantPagos === 1 ? "" : "s"}`, bg: [220, 252, 231], fg: GREEN },
        { titulo: "DIFERENCIA / RETENCIONES", valor: fmt(data.totalAjustes), sub: data.totalAjustes ? "Retenciones, notas de crédito y ajustes" : "Sin retenciones registradas", bg: [241, 245, 249], fg: [51, 65, 85] },
        { titulo: "SALDO PENDIENTE", valor: fmt(data.saldoFinal), sub: `A la fecha ${fFecha(data.hasta || data.emision)}${data.saldoAnterior ? ` (incluye saldo anterior ${fmt(data.saldoAnterior)})` : ""}`, bg: data.saldoFinal > 0 ? [254, 226, 226] : [220, 252, 231], fg: data.saldoFinal > 0 ? RED : GREEN },
    ];
    cards.forEach((c, i) => {
        const x = ML + i * (cw + gap);
        pdf.setFillColor(...c.bg); pdf.roundedRect(x, y, cw, cardH, 2.5, 2.5, "F");
        pdf.setFont("helvetica", "bold"); pdf.setFontSize(7.5); pdf.setTextColor(...c.fg);
        pdf.text(c.titulo, x + 5, y + 7);
        pdf.setFontSize(15);
        pdf.text(c.valor, x + 5, y + 15.5);
        pdf.setFont("helvetica", "normal"); pdf.setFontSize(6.8); pdf.setTextColor(90);
        pdf.text(pdf.splitTextToSize(c.sub, cw - 10)[0] as string, x + 5, y + 21.5);
    });

    // ── Pie ──
    const pageCount = pdf.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i);
        const fy = H - 7;
        pdf.setDrawColor(210); pdf.setLineWidth(0.2); pdf.line(ML, fy - 4, W - MR, fy - 4);
        pdf.setFont("helvetica", "italic"); pdf.setFontSize(7); pdf.setTextColor(120);
        pdf.text(`Estado de cuenta emitido el ${fFecha(data.emision)}. Calculado a partir de las facturas y pagos registrados.`, ML, fy);
        pdf.text(`Página ${i} de ${pageCount}`, W / 2, fy, { align: "center" });
        pdf.text("ARIFA - Protección contra Incendios", W - MR, fy, { align: "right" });
    }

    const nombreArchivo = `EstadoCuenta-${data.clienteNombre.replace(/[^\w]+/g, "_")}-${data.emision}.pdf`;
    if (modo === "blob") return pdf.output("blob");
    if (modo === "imprimir") {
        pdf.autoPrint();
        window.open(pdf.output("bloburl") as unknown as string, "_blank");
        return;
    }
    pdf.save(nombreArchivo);
};

export const generateCertificadoPDF = async (certId: string): Promise<void> => {
  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const resp = await fetch(`/api/certificado/${certId}`);
  if (!resp.ok) { alert("Certificado no encontrado"); return; }
  const { cert: data, ots } = await resp.json() as { cert: any; ots: any[] };

  const W = 210; const ML = 14; const MR = 14; const TW = W - ML - MR;
  const PAGE_BOTTOM = 268;
  const nCert = String(data.numero || "").padStart(4, "0");
  const fInsp = data.fechaInspeccion ? new Date(data.fechaInspeccion + "T12:00:00").toLocaleDateString("es-AR") : "-";
  const fVenc = data.fechaVencimiento ? new Date(data.fechaVencimiento + "T12:00:00").toLocaleDateString("es-AR") : "-";
  const DECLARACION_JURADA = `La información consignada precedentemente reviste el carácter de Declaración Jurada; su omisión o falsedad precederá al decaimiento de su validez, sin perjuicio de las sanciones que pudiera corresponder. El profesional interviniente declara que cumple con las competencias exigidas, por ley, para completar el presente trabajo.`;

  const fetchImgBase64 = async (url: string): Promise<string | null> => {
    try {
      const resp = await fetch(`/api/proxy-image?url=${encodeURIComponent(url)}`);
      if (!resp.ok) return null;
      const blob = await resp.blob();
      const dataUrl = await new Promise<string>((res, rej) => {
        const reader = new FileReader();
        reader.onloadend = () => res(reader.result as string);
        reader.onerror = rej;
        reader.readAsDataURL(blob);
      });
      const img = new Image();
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; img.src = dataUrl; });
      if (!img.naturalWidth || !img.naturalHeight) return null;
      const cnv = document.createElement("canvas");
      const maxPx = 1400;
      const ratio = Math.min(maxPx / img.naturalWidth, maxPx / img.naturalHeight, 1);
      cnv.width = Math.round(img.naturalWidth * ratio);
      cnv.height = Math.round(img.naturalHeight * ratio);
      cnv.getContext("2d")!.drawImage(img, 0, 0, cnv.width, cnv.height);
      return cnv.toDataURL("image/jpeg", 0.82);
    } catch { return null; }
  };

  const appendOTPagesToDoc = async (pdf: any, otData: any, logoPng: string | null) => {
    const otNum = String(otData.numero || "").padStart(4, "0");
    const fecStr = otData.fecha ? new Date(otData.fecha + "T12:00:00").toLocaleDateString("es-AR") : "-";
    const planillasEnOT: any[] = otData.planillasSeleccionadas || [];
    const fotosOT: string[] = otData.fotos || [];
    const tecnicosOT: any[] = otData.tecnicosOT || (otData.tecnicos || []).map((t: string) => ({ nombre: t }));
    const nuevaObs: string = otData.diagnostico || "";
    const firmaTecnico: string | null = otData.firmaTecnico || null;
    const firmaCliente: string | null = otData.firmaCliente || null;
    const nombreFirmaTecnico: string = otData.nombreFirmaTecnico || "";
    const nombreFirmaCliente: string = otData.nombreFirmaCliente || "";
    const HEADER_H = 30; const top = 10;

    const drawOTHeader = (pg: any) => {
      pg.setDrawColor(0, 34, 68); pg.setLineWidth(0.5); pg.rect(ML, top, TW, HEADER_H);
      if (logoPng) pg.addImage(logoPng, "PNG", ML + 2, top + 2, 28, 26);
      pg.line(ML + 33, top, ML + 33, top + HEADER_H);
      const rx = W - MR - 48; const cx = ML + 33 + (rx - ML - 33) / 2;
      pg.setFont(undefined as any, "bold"); pg.setFontSize(11); pg.setTextColor(0, 34, 68);
      pg.text("INSPECCIÓN TÉCNICA VINCULADA", cx, top + 9, { align: "center" });
      pg.setFontSize(14); pg.setTextColor(163, 31, 29); pg.text(`IT-${otNum}`, cx, top + 23, { align: "center" });
      pg.line(rx, top, rx, top + HEADER_H);
      pg.setFontSize(7); pg.setTextColor(0); pg.setFont(undefined as any, "normal");
      pg.text("Fecha:", rx + 2, top + 11); pg.text("Estado:", rx + 2, top + 18); pg.text("Planilla:", rx + 2, top + 25);
      pg.text(fecStr, rx + 18, top + 11);
      pg.text((otData.estado || "").toUpperCase(), rx + 18, top + 18);
      pg.text(planillasEnOT[0]?.codigo || "-", rx + 18, top + 25);
    };

    pdf.addPage();
    drawOTHeader(pdf);
    let y = top + HEADER_H + 8;

    autoTable(pdf, {
      startY: y, margin: { left: ML, right: MR },
      body: [
        [{ content: "CLIENTE / RAZÓN SOCIAL:", styles: { fontStyle: "bold", cellWidth: 45 } }, otData.clienteNombre || "-"],
        [{ content: "EMPRESA / SEDE:", styles: { fontStyle: "bold" } }, (otData.sedeRazonSocial || otData.clienteEmpresa || "-") + (otData.sedeNombre ? ` - SEDE: ${otData.sedeNombre}` : "")],
        [{ content: "DIRECCIÓN:", styles: { fontStyle: "bold" } }, otData.clienteDireccion || otData.direccion || "-"],
        [{ content: "TELÉFONO / CEL:", styles: { fontStyle: "bold" } }, otData.clienteTelefono || "-"],
      ],
      styles: { fontSize: 9, cellPadding: 3 }, tableLineColor: [0, 34, 68], tableLineWidth: 0.1
    });
    y = (pdf as any).lastAutoTable.finalY + 8;

    if (tecnicosOT.length > 0) {
      pdf.setFillColor(0, 34, 68); pdf.rect(ML, y, TW, 7, "F");
      pdf.setFontSize(8.5); pdf.setTextColor(255); pdf.setFont(undefined as any, "bold");
      pdf.text("EQUIPO TÉCNICO ASIGNADO", ML + 3, y + 5);
      y += 7.5;
      autoTable(pdf, { startY: y, margin: { left: ML, right: MR }, body: tecnicosOT.map((t: any) => [t.nombre]), styles: { fontSize: 8.5, cellPadding: 3 } });
      y = (pdf as any).lastAutoTable.finalY + 8;
    }

    const sevColors: Record<string, number[]> = { leve: [16, 185, 129], moderado: [245, 158, 11], critico: [239, 68, 68] };
    const todasObs = [
      nuevaObs.trim() ? { texto: `[GENERAL] ${nuevaObs}`, sev: "" } : null,
      ...planillasEnOT.flatMap((p: any) => (p.filasChecklist || []).filter((f: any) => f.observacion?.trim()).map((f: any) => ({ texto: `[${p.nombre}] ${f.descripcion}: ${f.observacion}`, sev: f.severidad || "" }))),
    ].filter(Boolean) as { texto: string; sev: string }[];

    if (todasObs.length > 0) {
      if (y > 240) { pdf.addPage(); drawOTHeader(pdf); y = top + HEADER_H + 10; }
      pdf.setFillColor(0, 34, 68); pdf.rect(ML, y, TW, 7, "F");
      pdf.setFontSize(8.5); pdf.setTextColor(255); pdf.setFont(undefined as any, "bold");
      pdf.text("RESUMEN DE OBSERVACIONES TÉCNICAS", ML + 3, y + 5);
      y += 7.5;
      autoTable(pdf, {
        startY: y, margin: { left: ML, right: MR },
        body: todasObs.map((o: any) => [o.texto, o.sev ? o.sev.toUpperCase() : ""]),
        styles: { fontSize: 8.5, cellPadding: 3 },
        columnStyles: { 1: { cellWidth: 35, halign: "center", fontStyle: "bold" } },
        willDrawCell: (cellData: any) => {
          if (cellData.column.index === 1 && cellData.section === "body") {
            const sev = todasObs[cellData.row.index]?.sev;
            if (sev && sevColors[sev]) pdf.setTextColor(sevColors[sev][0], sevColors[sev][1], sevColors[sev][2]);
          }
        }
      });
      y = (pdf as any).lastAutoTable.finalY + 10;
    }

    if (fotosOT.length > 0) {
      if (y > 220) { pdf.addPage(); drawOTHeader(pdf); y = top + HEADER_H + 10; }
      pdf.setFillColor(240, 240, 240); pdf.rect(ML, y, TW, 7, "F");
      pdf.setFontSize(8.5); pdf.setTextColor(0); pdf.setFont(undefined as any, "normal");
      pdf.text("REGISTRO FOTOGRÁFICO", ML + 3, y + 5);
      y += 10; let xPh = ML;
      for (const fUrl of fotosOT) {
        const b64 = await fetchImgBase64(fUrl);
        if (b64) {
          if (xPh + 45 > W - MR) { xPh = ML; y += 45; }
          if (y > 240) { pdf.addPage(); drawOTHeader(pdf); y = top + HEADER_H + 10; xPh = ML; }
          pdf.addImage(b64, "JPEG", xPh, y, 42, 42); xPh += 45;
        }
      }
      y += 50;
    }

    for (const p of planillasEnOT) {
      if (y > 240) { pdf.addPage(); drawOTHeader(pdf); y = top + HEADER_H + 10; }
      pdf.setFillColor(0, 34, 68); pdf.rect(ML, y, TW, 7, "F");
      pdf.setFontSize(8.5); pdf.setTextColor(255); pdf.setFont(undefined as any, "bold");
      pdf.text(`PLANILLA: ${p.nombre}`, ML + 3, y + 5);
      y += 9;
      autoTable(pdf, {
        startY: y, margin: { left: ML, right: MR },
        head: p.tipo === "checklist" ? [["Ítem", "Res.", "Observación", "Prio."]] : [p.columnas],
        body: p.tipo === "checklist"
          ? (p.filasChecklist || []).filter((f: any) => !f.esGrupo).map((f: any) => [f.descripcion, f.valor?.toUpperCase() || "", f.observacion || "-", f.severidad?.toUpperCase() || "-"])
          : (p.filasTabla || []).map((f: any) => (p.columnas || []).map((c: string) => f.celdas?.[c] || "-")),
        styles: { fontSize: p.tipo === "tabla_piso" && (p.columnas || []).length > 8 ? 6.5 : 7.5, cellPadding: 2 },
        headStyles: { fillColor: [80, 80, 80], overflow: "linebreak" }, theme: "grid"
      });
      y = (pdf as any).lastAutoTable.finalY + 10;
    }

    if (y > 230) { pdf.addPage(); drawOTHeader(pdf); y = top + HEADER_H + 10; }
    pdf.setDrawColor(200); pdf.line(ML, y, W - MR, y); y += 5;
    if (firmaTecnico) {
      try { pdf.addImage(firmaTecnico, "PNG", ML + 10, y, 40, 20); } catch {}
      pdf.setFontSize(8); pdf.setFont(undefined as any, "normal"); pdf.setTextColor(0);
      pdf.text(`Firma Técnico: ${nombreFirmaTecnico}`, ML + 10, y + 25);
    }
    if (firmaCliente) {
      try { pdf.addImage(firmaCliente, "PNG", W - MR - 50, y, 40, 20); } catch {}
      pdf.setFontSize(8); pdf.setFont(undefined as any, "normal"); pdf.setTextColor(0);
      pdf.text(`Firma Cliente: ${nombreFirmaCliente}`, W - MR - 50, y + 25);
    }
  };

  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  let logoDataUrl: string | null = null;
  try {
    const resp = await fetch("/logos/logoFondoTransparente.svg");
    const svgText = await resp.text();
    const blob = new Blob([svgText], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; img.src = url; });
    const cnv = document.createElement("canvas");
    cnv.width = img.naturalWidth || 300; cnv.height = img.naturalHeight || 150;
    cnv.getContext("2d")!.drawImage(img, 0, 0);
    logoDataUrl = cnv.toDataURL("image/png");
    URL.revokeObjectURL(url);
  } catch {}

  const drawHeader = (p: any) => {
    const H = 36; const T = 10;
    p.setDrawColor(0, 34, 68); p.setLineWidth(0.5); p.rect(ML, T, TW, H);
    p.setFillColor(255, 255, 255); p.rect(ML, T, 36, H, "F");
    if (logoDataUrl) p.addImage(logoDataUrl, "PNG", ML + 2, T + 3, 31, 26);
    p.line(ML + 36, T, ML + 36, T + H);
    const rx = W - MR - 52; const cx = ML + 36 + (rx - ML - 36) / 2;
    p.setFont(undefined, "bold"); p.setFontSize(9); p.setTextColor(0, 34, 68);
    p.text("Certificado de Instalaciones", cx, T + 8, { align: "center" });
    p.text("contra incendio, y emergencias", cx, T + 13, { align: "center" });
    p.setFontSize(7.5); p.setTextColor(163, 31, 29);
    p.text("DOCUMENTO TIENE CARÁCTER DE DECLARACIÓN JURADA.", cx, T + 19, { align: "center" });
    p.setTextColor(0); p.setFont(undefined, "bold"); p.setFontSize(9);
    p.text(`CERTIFICADO  N°${nCert}`, cx, T + 28, { align: "center" });
    p.setFont(undefined, "italic"); p.setFontSize(7); p.setTextColor(90);
    p.text("Ingeniería contra Incendio", ML + 2, T + H - 2);
    p.line(rx, T, rx, T + H);
    const rows = [["Rubro:", data.rubro || "-"], ["Fecha:", fInsp], ["Rev. planos:", data.revPlanos || "-"], ["Pagina:", String(p.getCurrentPageInfo().pageNumber)]];
    rows.forEach(([k, v]: string[], i: number) => {
      const ry = T + (H / 4) * i + (H / 8) + 1.5;
      p.setFont(undefined, "bold"); p.text(k, rx + 2, ry);
      p.setFont(undefined, "normal"); p.text(v, rx + 24, ry);
      if (i < 3) p.line(rx, T + (H / 4) * (i + 1), W - MR, T + (H / 4) * (i + 1));
    });
    p.line(ML, T + H, W - MR, T + H);
    return T + H + 6;
  };

  let y = drawHeader(pdf);
  autoTable(pdf, {
    startY: y, margin: { left: ML, right: MR },
    body: [
      [{ content: "Fecha de Inspección", styles: { fontStyle: "bold", cellWidth: 45 } }, fInsp, { content: "Fecha de Vencimiento", styles: { fontStyle: "bold", cellWidth: 45 } }, fVenc],
      [{ content: "Sistema certificado:", styles: { fontStyle: "bold" } }, { content: data.sistemaCertificado || "-", colSpan: 3, styles: { fontStyle: "bold", textColor: [163, 31, 29] } }],
      [{ content: "Cliente:", styles: { fontStyle: "bold" } }, { content: (data.clienteNombre || "-") + (data.sedeNombre ? ` - SEDE: ${data.sedeNombre}` : ""), colSpan: 3, styles: { halign: "center", fontStyle: "bold" } }],
      [{ content: "Razón social:", styles: { fontStyle: "bold" } }, { content: data.clienteCuit || data.sedeRazonSocial || data.clienteEmpresa || "-", colSpan: 3, styles: { halign: "center" } }],
      [{ content: "Domicilio:", styles: { fontStyle: "bold" } }, { content: data.clienteDireccion || "-", colSpan: 3 }],
      [{ content: "Responsable certificado:", styles: { fontStyle: "bold" } }, { content: data.responsableCertificado || "-", colSpan: 3 }],
      [{ content: "Empresa Certificante:", styles: { fontStyle: "bold" } }, { content: "ARIFA — INGENIERIA EN SEGURIDAD CONTRA INCENDIOS  |  CUIT 20-35108395-7  |  www.arifa.com.ar", colSpan: 3, styles: { fontStyle: "bold", textColor: [0, 34, 68] } }],
    ],
    styles: { fontSize: 9, cellPadding: 4 }, tableLineColor: [0, 34, 68], tableLineWidth: 0.3,
    didParseCell: (d: any) => { if (d.row.index === 6) d.cell.styles.fillColor = [245, 247, 255]; },
  });
  y = (pdf as any).lastAutoTable.finalY + 10;

  if (data.memoriaDescriptiva?.trim()) {
    if (y + 14 > PAGE_BOTTOM) { pdf.addPage(); y = drawHeader(pdf) + 5; }
    pdf.setFillColor(0, 34, 68); pdf.rect(ML, y, TW, 7, "F");
    pdf.setFontSize(8); pdf.setFont(undefined as any, "bold"); pdf.setTextColor(255);
    pdf.text("MEMORIA DESCRIPTIVA", ML + 3, y + 5);
    y += 11;

    for (const line of data.memoriaDescriptiva.split("\n")) {
      if (!line.trim()) { y += 3; continue; }
      const isHeader = line.trim() === line.trim().toUpperCase() && line.trim().length > 3;
      const lineH = isHeader ? 7 : 5.5;
      const wrapped = pdf.splitTextToSize(line.trim(), isHeader ? TW - 8 : TW);
      const blockH = wrapped.length * lineH + (isHeader ? 10 : 0);
      if (y + blockH > PAGE_BOTTOM) { pdf.addPage(); y = drawHeader(pdf) + 5; }
      if (isHeader) {
        y += 3;
        pdf.setFillColor(240, 244, 255); pdf.rect(ML, y - 3, TW, wrapped.length * lineH + 5, "F");
        pdf.setFillColor(0, 34, 68); pdf.rect(ML, y - 3, 3.5, wrapped.length * lineH + 5, "F");
        pdf.setFont(undefined as any, "bold"); pdf.setFontSize(9.5); pdf.setTextColor(0, 34, 68);
        pdf.text(wrapped, ML + 7, y + 1);
        y += wrapped.length * lineH + 6;
      } else {
        pdf.setFont(undefined as any, "normal"); pdf.setFontSize(9); pdf.setTextColor(40, 40, 40);
        pdf.text(wrapped, ML, y);
        y += wrapped.length * lineH;
      }
    }
    y += 8;
  }

  const fotos: string[] = data.fotos || [];
  if (fotos.length > 0) {
    if (y + 72 > PAGE_BOTTOM) { pdf.addPage(); y = drawHeader(pdf) + 5; }
    pdf.setFillColor(0, 34, 68); pdf.rect(ML, y, TW, 7, "F");
    pdf.setFontSize(8); pdf.setFont(undefined as any, "bold"); pdf.setTextColor(255);
    pdf.text("REGISTRO FOTOGRÁFICO", ML + 3, y + 5);
    y += 10;
    let col = 0;
    const imgW = (TW - 5) / 2; const imgH = 55;
    for (const url of fotos) {
      const b64 = await fetchImgBase64(url);
      if (b64) {
        if (y + imgH > PAGE_BOTTOM) { pdf.addPage(); y = drawHeader(pdf) + 5; col = 0; }
        pdf.addImage(b64, "JPEG", ML + col * (imgW + 5), y, imgW, imgH);
        col++;
        if (col === 2) { col = 0; y += imgH + 5; }
      }
    }
    if (col > 0) y += imgH + 5;
    y += 6;
  }

  const djLines = pdf.splitTextToSize(DECLARACION_JURADA, TW);
  if (y + djLines.length * 5 + 40 > PAGE_BOTTOM) { pdf.addPage(); y = drawHeader(pdf) + 5; }
  pdf.setFillColor(248, 249, 252); pdf.rect(ML, y, TW, 6, "F");
  pdf.setFont(undefined as any, "bold"); pdf.setFontSize(8.5); pdf.setTextColor(0, 34, 68);
  pdf.text("DECLARACIÓN JURADA", ML + 3, y + 4); y += 9;
  pdf.setFont(undefined as any, "normal"); pdf.setFontSize(8.5); pdf.setTextColor(40);
  pdf.text(djLines, ML, y); y += djLines.length * 5 + 10;

  if (y + 35 > PAGE_BOTTOM) { pdf.addPage(); y = drawHeader(pdf) + 5; }
  const bw = (TW - 10) / 2;
  pdf.rect(ML, y, bw, 28); pdf.rect(ML + bw + 10, y, bw, 28);
  pdf.setFontSize(8); pdf.setTextColor(80);
  pdf.text("Firma Profesional Interviniente", ML + 2, y + 4);
  pdf.text("Firma Propietario/Responsable del Inmueble", ML + bw + 12, y + 4);
  if (data.firmaProfesional) try { pdf.addImage(data.firmaProfesional, "PNG", ML + 5, y + 6, bw - 10, 18); } catch {}
  if (data.firmaCliente) try { pdf.addImage(data.firmaCliente, "PNG", ML + bw + 15, y + 6, bw - 10, 18); } catch {}

  for (const otData of ots) {
    try { await appendOTPagesToDoc(pdf, otData, logoDataUrl); } catch (e) { console.warn("Error adjuntando IT al PDF:", e); }
  }

  const total = pdf.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    pdf.setPage(i);
    const fy = 287;
    pdf.setDrawColor(200); pdf.setLineWidth(0.2); pdf.line(ML, fy - 5, W - MR, fy - 5);
    pdf.setFont(undefined as any, "italic"); pdf.setFontSize(7.5); pdf.setTextColor(120);
    pdf.text(`Emitido el ${fInsp}.`, ML, fy);
    pdf.text(`Página ${i} de ${total}`, W / 2, fy, { align: "center" });
    pdf.text("ARIFA - Protección contra Incendios", W - MR, fy, { align: "right" });
  }

  pdf.save(`ARIFA-Cert-${nCert}.pdf`);
};

// ============================================================
// OBLEAS — Tarjeta de control de extintores (4 por hoja A4)
// ============================================================
export interface ObleaImagen { dataUrl: string; ratio: number } // ratio = ancho / alto
export interface ObleaAssets { logo?: ObleaImagen | null; firmaDirector?: ObleaImagen | null; escudo?: ObleaImagen | null }

interface ObleaDatos {
  nroTarjeta: string; propietario: string; domicilio: string; marca: string; capacidad: string; agente: string;
  nroFabricacion: string; fechaFabricacion: string;
  cargaMes: string; cargaAnio: string; vencCargaMes: string; vencCargaAnio: string;
  phMes: string; phAnio: string; vencPhMes: string; vencPhAnio: string;
}

const mesAnio = (v?: string) => {
  if (!v) return { mes: "", anio: "" };
  const [anio, mes] = v.split("-");
  return { mes: mes || "", anio: anio || "" };
};

const datosOblea = (ficha: any, item: any): ObleaDatos => {
  const carga = mesAnio(ficha.fechaServicio);
  const vencCarga = mesAnio(item.vencimientoCarga);
  const ph = mesAnio(item.ultimaPH);
  const vencPh = mesAnio(item.proximaPH);
  return {
    nroTarjeta: String(item.nroTarjeta || ""),
    propietario: ficha.clienteEmpresa || ficha.clienteNombre || "",
    domicilio: ficha.domicilio || ficha.sedeNombre || "",
    marca: item.marca === "Otro" ? (item.marcaOtro || "") : (item.marca || ""),
    capacidad: item.capacidad === "Otro" ? (item.capacidadOtro || "") : (item.capacidad || ""),
    agente: AGENTES_NOMBRE[item.agente] || item.agente || "",
    nroFabricacion: item.nroFabricacion || "",
    fechaFabricacion: item.mesFab && item.anioFab ? `${item.mesFab}/${item.anioFab}` : (item.anioFab || ""),
    cargaMes: carga.mes, cargaAnio: carga.anio,
    vencCargaMes: vencCarga.mes, vencCargaAnio: vencCarga.anio,
    phMes: ph.mes, phAnio: ph.anio,
    vencPhMes: vencPh.mes, vencPhAnio: vencPh.anio,
  };
};

const NAVY: [number, number, number] = [27, 47, 94];

// Dibuja una tarjeta dentro de una celda A6 (105 x 148,5 mm) de la hoja. Las coordenadas están medidas sobre la plantilla (716 x 1013 px).
const dibujarOblea = (pdf: any, ox: number, oy: number, d: ObleaDatos, assets: ObleaAssets, emisor: typeof OBLEA_EMISOR) => {
  const s = 95 / 660;
  const X = (px: number) => ox + 5 + (px - 30) * s;
  const Y = (py: number) => oy + 5 + (py - 40) * s;
  const L = (px: number) => px * s;

  const ajustar = (t: string, maxW: number, size: number, min = 4.5) => {
    let sz = size;
    pdf.setFontSize(sz);
    while (sz > min && pdf.getTextWidth(t) > maxW) { sz -= 0.3; pdf.setFontSize(sz); }
    return sz;
  };
  const texto = (t: string, x: number, y: number, size: number, opts: { bold?: boolean; color?: number[]; align?: "left" | "center" | "right"; maxW?: number } = {}) => {
    pdf.setFont("helvetica", opts.bold ? "bold" : "normal");
    pdf.setTextColor(...(opts.color || NAVY));
    if (opts.maxW) {
      ajustar(t, opts.maxW, size);
      while (t.length > 1 && pdf.getTextWidth(t) > opts.maxW) t = t.slice(0, -1);
    } else pdf.setFontSize(size);
    pdf.text(t, x, y, { align: opts.align || "left" });
  };
  // jsPDF pierde el color de relleno al escribir texto, por eso se fija antes de cada bloque relleno.
  const relleno = (x: number, y: number, w: number, h: number) => {
    pdf.setFillColor(...NAVY);
    pdf.rect(x, y, w, h, "F");
  };
  const imagen = (img: ObleaImagen | null | undefined, x: number, y: number, maxW: number, maxH: number) => {
    if (!img) return;
    let w = maxW; let h = w / img.ratio;
    if (h > maxH) { h = maxH; w = h * img.ratio; }
    try { pdf.addImage(img.dataUrl, "PNG", x + (maxW - w) / 2, y + (maxH - h) / 2, w, h); } catch { /* imagen inválida: se omite */ }
  };

  pdf.setDrawColor(...NAVY);
  pdf.setFillColor(...NAVY);

  // ── Encabezado ──
  pdf.setLineWidth(0.35);
  pdf.rect(X(30), Y(40), L(660), L(182));
  pdf.line(X(360), Y(40), X(360), Y(222));
  relleno(X(30), Y(206), L(330), L(16));
  texto(`${emisor.titular}   CUIL: ${emisor.cuil}`, X(195), Y(218), 4.6, { bold: true, color: [255, 255, 255], align: "center", maxW: L(320) });
  imagen(assets.logo, X(110), Y(58), L(160), L(140));

  imagen(assets.escudo, X(388), Y(52), L(46), L(52));
  ["REGISTRO MUNICIPAL", "DE FABRICANTES, REPARADORES", "Y RECARGADORES DE MATAFUEGOS."].forEach((t, i) =>
    texto(t, X(440), Y(66 + i * 14) + 0.8, 5.1, { bold: true, maxW: L(245) }));
  texto("INSCRIPCIÓN REGISTRO MUNICIPAL:", X(393), Y(117) + 0.8, 4.3, { bold: true });
  texto(emisor.inscripcionMunicipal, X(393) + pdf.getTextWidth("INSCRIPCIÓN REGISTRO MUNICIPAL:") + 1.2, Y(117) + 0.9, 6.2, { color: [0, 0, 0] });

  relleno(X(390), Y(135), L(294), L(45));
  texto("TARJETA DE CONTROL", X(537), Y(154), 6.4, { bold: true, color: [255, 255, 255], align: "center" });
  texto("DE EXTINTORES", X(537), Y(171), 6.4, { bold: true, color: [255, 255, 255], align: "center" });
  pdf.rect(X(390), Y(180), L(294), L(42));
  texto("N°", X(410), Y(208), 9.5, { bold: true });
  pdf.setLineWidth(0.3);
  pdf.line(X(445), Y(211), X(660), Y(211));
  texto(d.nroTarjeta, X(552), Y(208), 10, { bold: true, color: [0, 0, 0], align: "center", maxW: L(200) });

  // ── Datos del equipo ──
  const campo = (etiqueta: string, xEt: number, yc: number, xIni: number, xFin: number, valor: string) => {
    texto(etiqueta, X(xEt), Y(yc) + 1, 7.3, { bold: true });
    const xv = Math.max(X(xIni), X(xEt) + pdf.getTextWidth(etiqueta) + 1);
    pdf.setDrawColor(170, 170, 170);
    pdf.setLineWidth(0.15);
    pdf.line(xv, Y(yc) + 2.1, X(xFin), Y(yc) + 2.1);
    if (valor) texto(valor, xv + 0.8, Y(yc) + 1, 7.8, { bold: true, color: [0, 0, 0], maxW: X(xFin) - xv - 1 });
  };
  campo("PROPIETARIO:", 50, 262, 187, 680, d.propietario);
  campo("DOMICILIO:", 50, 295, 164, 680, d.domicilio);
  campo("MARCA:", 50, 328, 132, 345, d.marca);
  campo("CAPACIDAD:", 358, 328, 481, 680, d.capacidad);
  campo("TIPO DE AGENTE EXTINTOR:", 50, 362, 318, 680, d.agente);
  campo("N° DE FABRICACION:", 50, 397, 247, 347, d.nroFabricacion);
  campo("FECHA DE FABRICACION:", 353, 397, 591, 680, d.fechaFabricacion);

  // ── Recuadros de fechas (MES / AÑO) ──
  pdf.setDrawColor(...NAVY);
  const recuadro = (top: number, et1: string, et2: string, v1: [string, string], v2: [string, string]) => {
    pdf.setDrawColor(...NAVY);
    pdf.setLineWidth(0.35);
    pdf.roundedRect(X(45), Y(top), L(633), L(96), 1.8, 1.8);
    pdf.line(X(45), Y(top + 48), X(678), Y(top + 48));
    pdf.line(X(498), Y(top), X(498), Y(top + 96));
    [top, top + 48].forEach((ty, r) => {
      relleno(X(498), Y(ty), L(180), L(17));
      texto("MES", X(542), Y(ty + 13), 4.6, { bold: true, color: [255, 255, 255], align: "center" });
      texto("AÑO", X(632), Y(ty + 13), 4.6, { bold: true, color: [255, 255, 255], align: "center" });
      pdf.setDrawColor(...NAVY);
      pdf.line(X(587), Y(ty + 17), X(587), Y(ty + 48));
      const [mes, anio] = r === 0 ? v1 : v2;
      texto(mes, X(542), Y(ty + 36), 8.4, { bold: true, color: [0, 0, 0], align: "center" });
      texto(anio, X(632), Y(ty + 36), 8.4, { bold: true, color: [0, 0, 0], align: "center" });
    });
    texto(et1, X(67), Y(top + 28) + 0.9, 7.3, { bold: true });
    texto(et2, X(65), Y(top + 70) + 0.9, 7.3, { bold: true });
  };
  recuadro(427, "FECHA DE CARGA/MANTENIMIENTO", "VENCIMIENTO DE CARGA", [d.cargaMes, d.cargaAnio], [d.vencCargaMes, d.vencCargaAnio]);
  recuadro(532, "FECHA DE PRUEBA HIDRÁULICA", "VENCIMIENTO DE PRUEBA HIDRÁULICA", [d.phMes, d.phAnio], [d.vencPhMes, d.vencPhAnio]);

  // ── Director técnico ──
  pdf.setDrawColor(...NAVY);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(X(45), Y(637), L(633), L(85), 1.8, 1.8);
  texto("DIRECTOR TÉCNICO:", X(67), Y(658) + 0.9, 7.3, { bold: true });
  texto(emisor.directorTitulo, X(87), Y(688), 5.6, { color: [0, 0, 0] });
  texto(emisor.directorMatricula, X(87), Y(705), 5.6, { color: [0, 0, 0] });
  imagen(assets.firmaDirector, X(340), Y(640), L(270), L(78));

  // ── Pie ──
  relleno(X(30), Y(733), L(660), L(135));
  texto(emisor.empresa, X(360), Y(775), 8.4, { bold: true, color: [255, 255, 255], align: "center", maxW: L(630) });
  emisor.responsables.forEach((r, i) => texto(r, X(360), Y(812 + i * 30), 6.6, { bold: true, color: [255, 255, 255], align: "center", maxW: L(630) }));
  pdf.setDrawColor(...NAVY);
  pdf.rect(X(30), Y(868), L(660), L(110));
  [emisor.email, emisor.direccion, emisor.telefonos].forEach((t, i) =>
    texto(t, X(360), Y(898 + i * 30), 7.2, { bold: true, align: "center", maxW: L(600) }));
};

// Arma el PDF (sin depender del navegador). Devuelve null si no hay equipos de ARIFA con número de tarjeta.
export const buildObleasPdf = async (ficha: any, opts: { assets: ObleaAssets; inscripcionMunicipal?: string }) => {
  const { default: jsPDF } = await import("jspdf");
  const items = (ficha.items || []).filter((it: any) =>
    (it.mantenimientoPor || MANTENIMIENTO_ARIFA) === MANTENIMIENTO_ARIFA && String(it.nroTarjeta || "").trim());
  if (items.length === 0) return null;

  const emisor = { ...OBLEA_EMISOR, inscripcionMunicipal: opts.inscripcionMunicipal || OBLEA_EMISOR.inscripcionMunicipal };
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  items.forEach((it: any, i: number) => {
    if (i > 0 && i % 4 === 0) pdf.addPage();
    const pos = i % 4;
    dibujarOblea(pdf, (pos % 2) * 105, Math.floor(pos / 2) * 148.5, datosOblea(ficha, it), opts.assets, emisor);
  });

  const paginas = Math.ceil(items.length / 4);
  for (let p = 1; p <= paginas; p++) {
    pdf.setPage(p);
    pdf.setDrawColor(200, 200, 200);
    pdf.setLineWidth(0.1);
    pdf.setLineDashPattern([1.5, 1.5], 0);
    pdf.line(105, 0, 105, 297);
    pdf.line(0, 148.5, 210, 148.5);
    pdf.setLineDashPattern([], 0);
  }
  return { pdf, cantidad: items.length };
};

const cargarImagen = async (url: string, svg = false): Promise<ObleaImagen | null> => {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    const objUrl = URL.createObjectURL(svg ? new Blob([await blob.text()], { type: "image/svg+xml" }) : blob);
    const img = new Image();
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; img.src = objUrl; });
    const c = document.createElement("canvas");
    c.width = svg ? 600 : img.naturalWidth;
    c.height = svg ? Math.round(600 * ((img.naturalHeight || 1) / (img.naturalWidth || 1))) : img.naturalHeight;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(objUrl);

    // El logo SVG trae mucho margen transparente: se recorta al contenido visible.
    let out = c;
    if (svg) {
      const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
      let minX = width, minY = height, maxX = -1, maxY = -1;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (data[(y * width + x) * 4 + 3] > 8) {
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX >= 0) {
        out = document.createElement("canvas");
        out.width = maxX - minX + 1; out.height = maxY - minY + 1;
        out.getContext("2d")!.drawImage(c, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
      }
    }
    return { dataUrl: out.toDataURL("image/png"), ratio: out.width / out.height };
  } catch { return null; }
};

// Devuelve la cantidad de obleas generadas (0 si no había equipos de ARIFA con número de tarjeta).
export const generateObleasPDF = async (ficha: any, inscripcionMunicipal?: string): Promise<number> => {
  const [logo, firmaDirector, escudo] = await Promise.all([
    cargarImagen("/logos/logoFondoTransparente.svg", true),
    cargarImagen("/firmas/director-tecnico.png"),
    cargarImagen("/logos/escudo-municipal.png"),
  ]);
  const res = await buildObleasPdf(ficha, { assets: { logo, firmaDirector, escudo }, inscripcionMunicipal });
  if (!res) return 0;
  res.pdf.save(`Obleas_FT${String(ficha.numeroFicha || "").padStart(5, "0")}.pdf`);
  return res.cantidad;
};

// ── Certificado de capacitación (A4 apaisado), según el modelo que armó ARIFA ──
// Los textos propios de cada tema (título, contenidos, carga horaria, normativa…) vienen en `c.config`;
// lo que no esté cargado simplemente no se imprime.
export const generateCertificadoCapacitacionPDF = async (
  c: import("./capacitaciones").CertificadoCapacitacion,
): Promise<void> => {
  const { FIRMANTES, formatDni } = await import("./capacitaciones");
  const { default: jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  type RGB = [number, number, number];
  const W = 297; const cx = W / 2;
  const NAVY: RGB = [35, 34, 79];
  const GOLD: RGB = [184, 144, 26];
  const GRAY: RGB = [85, 85, 95];
  const SOFT: RGB = [125, 125, 135];
  const cfg = c.config || {};

  // Instructores: con uno, su sello de licenciado + el de socio gerente del otro (firma por ARIFA).
  // Con los dos, los dos sellos de licenciado como instructores.
  const instructores: import("./capacitaciones").InstructorId[] = cfg.instructores?.length ? cfg.instructores : ["facundo"];
  const ambos = instructores.includes("facundo") && instructores.includes("ariel");
  const izq = ambos ? "facundo" : instructores[0];
  const der = ambos ? "ariel" : (izq === "facundo" ? "ariel" : "facundo");

  const [logo, firmaIzq, firmaDer] = await Promise.all([
    cargarImagen("/logos/logoFondoTransparente.svg", true),
    cargarImagen(FIRMANTES[izq].licenciado),
    cargarImagen(ambos ? FIRMANTES[der].licenciado : FIRMANTES[der].socioGerente),
  ]);

  // ── Barra de colores, marco y franjas doradas ──
  const barra: RGB[] = [[37, 99, 160], [190, 45, 40], [46, 139, 71], [196, 154, 28]];
  barra.forEach((col, i) => { pdf.setFillColor(...col); pdf.rect((W / 4) * i, 0, W / 4, 3, "F"); });
  pdf.setFillColor(253, 252, 248); pdf.setDrawColor(...NAVY); pdf.setLineWidth(0.9);
  pdf.roundedRect(10, 10, W - 20, 190, 2, 2, "FD");
  pdf.setDrawColor(...GOLD); pdf.setLineWidth(0.3);
  pdf.roundedRect(12, 12, W - 24, 186, 1, 1, "S");
  pdf.setFillColor(...GOLD);
  const franja = (x: number, w: number) => pdf.lines([[w, 0], [-2, 4], [-w, 0]], x + 2, 203, [1, 1], "F", true);
  franja(20, 12); franja(34, 58);

  if (logo) {
    const lh = 29;
    pdf.addImage(logo.dataUrl, "PNG", 20, 16, lh * logo.ratio, lh);
  }

  // ── Helpers de texto ──
  const fuente = (size: number, bold = false, color: RGB = GRAY) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal"); pdf.setFontSize(size); pdf.setTextColor(...color);
  };
  const espaciado = (t: string, y: number, size: number, cs: number, color: RGB) => {
    fuente(size, true, color);
    const w = pdf.getTextWidth(t) + cs * (t.length - 1);
    pdf.text(t, cx - w / 2, y, { charSpace: cs });
  };
  /** Línea centrada con partes en negrita. */
  const rica = (partes: { t: string; b?: boolean; color?: RGB }[], y: number, size: number) => {
    const anchos = partes.map(p => { fuente(size, p.b); return pdf.getTextWidth(p.t); });
    let x = cx - anchos.reduce((a, b) => a + b, 0) / 2;
    partes.forEach((p, i) => { fuente(size, p.b, p.color || (p.b ? NAVY : GRAY)); pdf.text(p.t, x, y); x += anchos[i]; });
  };
  /** Párrafo centrado; devuelve la y de la última línea. */
  const parrafo = (t: string, y: number, size: number, ancho: number, bold = false, color: RGB = GRAY, interlineado = 0.45) => {
    fuente(size, bold, color);
    const lineas: string[] = pdf.splitTextToSize(t, ancho);
    lineas.forEach((l, i) => pdf.text(l, cx, y + i * size * interlineado, { align: "center" }));
    return y + (lineas.length - 1) * size * interlineado;
  };

  const fechaLarga = new Date(c.fecha).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" });

  // ── Número y fecha (arriba a la derecha) ──
  fuente(9, false, SOFT); pdf.text("Certificado N°", W - 20, 21, { align: "right" });
  fuente(12, true, NAVY); pdf.text(c.numero || "", W - 20, 27, { align: "right" });
  fuente(9, false, SOFT); pdf.text(fechaLarga, W - 20, 32.5, { align: "right" });

  // ── Cuerpo ──
  espaciado("CERTIFICADO", 44, 38, 2.2, NAVY);
  espaciado("DE CAPACITACIÓN", 51.5, 10.5, 1.6, GOLD);
  parrafo("ARIFA · Seguridad contra incendios · Higiene y Seguridad Laboral certifica que", 63, 12, 240);

  const nombre = `${c.nombre} ${c.apellido}`.trim();
  let y = parrafo(nombre, 78, 30, 200, true, NAVY, 0.42);
  fuente(30, true);
  const anchoNombre = Math.max(...(pdf.splitTextToSize(nombre, 200) as string[]).map(l => pdf.getTextWidth(l)));
  pdf.setDrawColor(...GOLD); pdf.setLineWidth(0.5);
  pdf.line(cx - anchoNombre / 2 - 8, y + 4, cx + anchoNombre / 2 + 8, y + 4);

  y += 11;
  parrafo([`DNI ${formatDni(c.dni)}`, c.datoExtra].filter(Boolean).join("    ·  "), y, 11, 240);

  y += 11;
  const rol = (cfg.rolParticipante || "").trim() || "personal";
  rica([{ t: `${rol} de ` }, { t: c.empresa || "—", b: true }, { t: ", asistió y aprobó la capacitación" }], y, 12);

  y += 10;
  y = parrafo((cfg.titulo || c.tema).toUpperCase(), y, 17, 250, true, NAVY, 0.42);

  y += 9.5;
  const modalidad = cfg.modalidad || "virtual";
  const dictada = `${modalidad === "presencial" ? "dictada" : "realizada"} el ${fechaLarga}`
    + (cfg.lugar?.trim() ? ` en ${cfg.lugar.trim()}` : "")
    + `, en modalidad ${modalidad}`
    + (cfg.cargaHoraria?.trim() ? `, con una carga horaria de ${cfg.cargaHoraria.trim()}` : "")
    + ".";
  y = parrafo(dictada, y, 12, 260);

  if (cfg.contenidos?.trim()) {
    // "Contenidos:" en negrita al principio de la primera línea.
    y += 9.5;
    const size = 9; const etiqueta = "Contenidos: ";
    fuente(size);
    const lineas: string[] = pdf.splitTextToSize(etiqueta + cfg.contenidos.trim(), 240);
    lineas.slice(0, 4).forEach((l, i) => {
      const yy = y + i * size * 0.5;
      if (i === 0 && l.startsWith(etiqueta)) rica([{ t: "Contenidos:", b: true }, { t: l.slice(etiqueta.length - 1), color: SOFT }], yy, size);
      else { fuente(size, false, SOFT); pdf.text(l, cx, yy, { align: "center" }); }
    });
  }

  // ── Firmas y empresa ──
  const yLinea = 176.5;
  // La firma se apoya sobre la línea (el sello queda arriba, como en el papel).
  const firmaEn = (img: { dataUrl: string; ratio: number } | null, centro: number) => {
    if (!img) return;
    let h = 44; let w = h * img.ratio;
    if (w > 84) { w = 84; h = w / img.ratio; }
    pdf.addImage(img.dataUrl, "PNG", centro - w / 2, yLinea + 2 - h, w, h, undefined, "FAST");
  };
  const colIzq = 58; const colDer = 239;
  pdf.setDrawColor(...NAVY); pdf.setLineWidth(0.25);
  pdf.line(20, yLinea, 96, yLinea); pdf.line(200, yLinea, 277, yLinea);
  firmaEn(firmaIzq, colIzq);
  firmaEn(firmaDer, colDer);
  fuente(9.5, false, GRAY); pdf.text("Instructor a cargo", colIzq, yLinea + 9.5, { align: "center" });
  if (ambos) {
    pdf.text("Instructor a cargo", colDer, yLinea + 9.5, { align: "center" });
  } else {
    fuente(9.5, true, NAVY); pdf.text("ARIFA", colDer, yLinea + 5.2, { align: "center" });
    fuente(9.5, false, GRAY); pdf.text("Seguridad contra incendios · Higiene y Seguridad", colDer, yLinea + 9.5, { align: "center" });
  }

  pdf.setDrawColor(...NAVY); pdf.setLineWidth(0.3); pdf.setFillColor(255, 255, 255);
  pdf.roundedRect(cx - 42, 166.5, 84, 21, 2.5, 2.5, "FD");
  espaciado("EMPRESA CONTRATANTE", 173, 7, 0.6, GOLD);
  parrafo(c.empresa || "—", 179.5, 11.5, 78, true, NAVY);
  if (c.sede) parrafo(c.sede, 184.5, 8, 78, false, SOFT);

  // ── Pie ──
  if (cfg.normativa?.trim()) {
    fuente(8, false, SOFT);
    pdf.text((pdf.splitTextToSize(cfg.normativa.trim(), 125) as string[])[0], 20, 194);
  }
  if (cfg.aclaracion?.trim()) {
    fuente(7.5, false, SOFT);
    pdf.text((pdf.splitTextToSize(cfg.aclaracion.trim(), 135) as string[])[0], W - 20, 194, { align: "right" });
  }

  const archivo = `${c.numero}_${c.apellido}_${c.nombre}`.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9-]+/g, "_");
  pdf.save(`Certificado_${archivo}.pdf`);
};
