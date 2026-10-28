import json, sys
from pathlib import Path
D = Path(sys.argv[1]); d = json.loads((D/"catalogo.json").read_text())
L = ["# Fuentes del catálogo (Bolivia)", "", f"Fecha de descarga de todos los archivos: 2026-10-27. Archivos crudos en `datos/raw/` (ine/, wb/, cepal/). Script: `datos/scripts/build.py`. Trazabilidad celda/elemento por valor: `datos/trazabilidad.json`.", "",
     "| Código | Indicador | Fuente | Desagregaciones | Años | URL descargada |", "|---|---|---|---|---|---|"]
for i in d["indicadores"]:
    vs = [v for v in d["valores"] if v["indicador"] == i["codigo"]]
    ys = sorted({v["anio"] for v in vs}); ts = sorted({v["tipoDesagregacion"] for v in vs})
    L.append(f"| {i['codigo']} | {i['nombre']} ({i['unidad']}) | {i['fuente']} | {', '.join(ts)} | {ys[0]}-{ys[-1]} ({len(vs)} valores) | {i['urlFuente']} |")
L += ["", "Desagregación departamental de pobreza (INE): POB_MOD → https://nube.ine.gob.bo/index.php/s/AnJyjxVMfERfWeA/download (10.3060106-rev25.xlsx); POB_EXT → https://nube.ine.gob.bo/index.php/s/ZWnDDuYv9evyJIq/download (08.3060107-rev25.xlsx). Enlaces tomados de https://www.ine.gob.bo/index.php/estadisticas-economicas/encuestas-de-hogares/ (raw/ine/eh.html).",
      "Metadatos (fichas): Banco Mundial `https://api.worldbank.org/v2/es/indicator/<CODE>?format=json` (raw/wb/metaes_*.json; inglés en meta_*.json, WGI en seriesmeta_*.json); CEPALSTAT `https://api-cepalstat.cepal.org/cepalstat/api/v1/indicator/<ID>/metadata?lang=es&format=json` (raw/cepal/meta_*.json); INE: notas al pie de cada cuadro xlsx.",
      "", "## Notas y limitaciones", "",
      "- INE pobreza/Gini: se usó la *Serie EPP Rev. 2025* (archivos `*-rev25.xlsx`). También se guardaron las versiones de la serie anterior (sin `-rev25`) y 12.3060104.xlsx, no usadas.",
      "- INE 'pobreza moderada' = 'Incidencia de pobreza (FGT0)' del INE (población bajo la línea de pobreza, incluye pobres extremos).",
      "- INE departamental: el cuadro advierte que algunas estimaciones tienen coeficiente de variación >20% (uso referencial); en 2025 Beni y Pando entre 15% y 20%. Valores departamentales vienen redondeados a 2 decimales en el archivo original.",
      "- INE Gini: no hubo Encuesta de Hogares 2010; serie desde 2011. Valores en escala 0-1 (4 decimales).",
      "- Desocupación: no se pudo obtener la serie oficial reciente del INE (la página de la Encuesta Continua de Empleo no expone archivos descargables en HTML estático; los cuadros de la Encuesta de Hogares descargables llegan sólo a 2017). Se usó la estimación modelada OIT vía Banco Mundial (SL.UEM.TOTL.ZS, SL.UEM.1524.ZS).",
      "- FMI DataMapper (api/v1) devolvió 403 Access Denied (raw/imf/). Banco Mundial no tiene datos para Bolivia en GC.DOD.TOTL.GD.ZS, GC.NLD.TOTL.GD.ZS, GC.TAX.TOTL.GD.ZS, GC.REV.XGRT.GD.ZS, GC.XPN.TOTL.GD.ZS (respuestas vacías guardadas). Por eso los indicadores fiscales provienen de CEPALSTAT (cifras oficiales del MEFP).",
      "- CEPAL deuda pública SPNF: 2010-2021 marcadas 'Información disponible al cierre del Estudio Económico de América Latina y el Caribe 2026'; 2022 también con nota 'Cifras preliminares al tercer trimestre de 2025'.",
      "- UDAPE: el Dossier de Estadísticas es un sistema interactivo (Looker Studio / visor web); no se encontraron archivos xls descargables directamente. No se usó.",
      "- Coyuntura: no se incluyeron indicadores (el esquema sólo admite año; series mensuales/trimestrales quedan fuera).",
      "- Banco Mundial: valores 2025 (PIB, inflación, población, etc.) son las cifras publicadas a la fecha de descarga y pueden ser revisadas. Se omitieron valores nulos y años < 2010.",
      "- Fichas: textos en español del Banco Mundial/CEPAL/INE; para CO2 (EN.GHG.CO2.PC.CE.AR5), remesas y WGI el metadato sólo estaba en inglés y se tradujo fielmente (indicado en la ficha)."]
(D/"FUENTES.md").write_text("\n".join(L)+"\n", encoding="utf-8")
