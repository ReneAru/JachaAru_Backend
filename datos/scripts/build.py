"""Construye datos/catalogo.json a partir de las descargas crudas en datos/raw/.
Uso: /home/quirrod/.venvs/whisper/bin/python -I build.py <dir_datos>
Ningún valor se calcula ni estima: todo se lee de los archivos descargados (solo se redondea).
"""
import json, re, sys, warnings, datetime
from pathlib import Path
import openpyxl

warnings.filterwarnings("ignore")
D = Path(sys.argv[1])
RAW = D / "raw"
Y0 = 2010

NUBE = "https://nube.ine.gob.bo/index.php/s/{}/download"
INE_FILES = {  # archivo local -> id nube (Serie EPP Rev. 2025)
    "07.3060102-rev25.xlsx": "ybB63ivM10ViiJH",  # pobreza extrema por área
    "08.3060107-rev25.xlsx": "ZWnDDuYv9evyJIq",  # pobreza extrema por departamento
    "09.3060101-rev25.xlsx": "pmC0tIulettaTEG",  # pobreza por área
    "10.3060106-rev25.xlsx": "AnJyjxVMfERfWeA",  # pobreza por departamento
    "11.3060103-rev25.xlsx": "0ap0uccAMh9zMX5",  # Gini por área
}

DEPTOS = {"CHUQUISACA": "Chuquisaca", "LA PAZ": "La Paz", "COCHABAMBA": "Cochabamba", "ORURO": "Oruro",
          "POTOSÍ": "Potosí", "TARIJA": "Tarija", "SANTA CRUZ": "Santa Cruz", "BENI": "Beni", "PANDO": "Pando"}
AREAS = {"BOLIVIA": ("Nacional", "Bolivia"), "ÁREA URBANA": ("Área", "Urbana"), "ÁREA RURAL": ("Área", "Rural")}

indicadores, valores = [], []
trace = {}  # (cod, tipo, desag, anio) -> origen en archivo crudo


def add(cod, tipo, desag, anio, v, nd, origen):
    if v is None:
        return
    if isinstance(v, str):
        raise ValueError(f"valor no numérico {cod} {desag} {anio}: {v!r}")
    anio = int(anio)
    if anio < Y0:
        return
    val = round(float(v), nd) if nd > 0 else int(round(float(v)))
    valores.append({"indicador": cod, "tipoDesagregacion": tipo, "desagregacion": desag, "anio": anio, "valor": val})
    trace[(cod, tipo, desag, anio)] = origen


def rows(fname):
    ws = openpyxl.load_workbook(RAW / "ine" / fname, data_only=True).worksheets[0]
    return ws, [list(r) for r in ws.iter_rows(values_only=True)]


def notes(rs, start_pat):
    out = []
    for r in rs:
        c = r[0]
        if isinstance(c, str) and re.match(start_pat, c.strip()):
            out.append(" ".join(c.split()))
    return out


# ---------------- INE: pobreza por área ----------------
def ine_area(fname, rowlabel_pat, cod):
    ws, rs = rows(fname)
    hdr = next(i for i, r in enumerate(rs) if r[0] and str(r[0]).strip().startswith("INDICADOR"))
    years = rs[hdr]
    cur = None
    for i, r in enumerate(rs[hdr + 1:], start=hdr + 2):
        lab = (r[0] or "").strip() if isinstance(r[0], str) else r[0]
        if isinstance(lab, str) and lab.upper() in AREAS and all(c is None for c in r[1:]):
            cur = AREAS[lab.upper()]
            continue
        if cur and isinstance(lab, str) and re.search(rowlabel_pat, lab):
            for j, y in enumerate(years):
                if isinstance(y, int):
                    add(cod, cur[0], cur[1], y, r[j], 2, f"{fname} hoja '{ws.title}' fila {i} ('{lab}', bloque {cur[1]}), columna {openpyxl.utils.get_column_letter(j+1)} (año {y})")
    return rs


def ine_depto(fname, rowlabel_pat, cod):
    ws, rs = rows(fname)
    hdr = next(i for i, r in enumerate(rs) if r[0] and str(r[0]).strip().startswith("DEPARTAMENTO"))
    years = rs[hdr]
    cur = None
    for i, r in enumerate(rs[hdr + 1:], start=hdr + 2):
        lab = r[0].strip() if isinstance(r[0], str) else r[0]
        if isinstance(lab, str) and lab.rstrip("(*) ").upper() in DEPTOS and all(c is None for c in r[1:]):
            cur = DEPTOS[lab.rstrip("(*) ").upper()]
            continue
        if isinstance(lab, str) and lab.upper() == "BOLIVIA":
            cur = None
            continue
        if cur and isinstance(lab, str) and re.search(rowlabel_pat, lab):
            for j, y in enumerate(years):
                if isinstance(y, int):
                    add(cod, "Departamento", cur, y, r[j], 2, f"{fname} hoja '{ws.title}' fila {i} ('{lab}', bloque {cur}), columna {openpyxl.utils.get_column_letter(j+1)} (año {y})")
    return rs


rs_mod = ine_area("09.3060101-rev25.xlsx", r"^Incidencia de pobreza \(FGT0\)", "POB_MOD")
ine_depto("10.3060106-rev25.xlsx", r"^Incidencia de pobreza \(FGT0\)", "POB_MOD")
rs_ext = ine_area("07.3060102-rev25.xlsx", r"^Incidencia de pobreza extrema\s+\(FGT0\)", "POB_EXT")
ine_depto("08.3060107-rev25.xlsx", r"^Incidencia de pobreza extrema\s+\(FGT0\)", "POB_EXT")
ine_area("09.3060101-rev25.xlsx", r"^Brecha de pobreza \(FGT1\)", "BRECHA_POB")

# Gini (filas Bolivia / Área Urbana / Área Rural)
ws, rs_g = rows("11.3060103-rev25.xlsx")
hdr = next(i for i, r in enumerate(rs_g) if r[0] == "INDICADOR")
years = rs_g[hdr]
for i, r in enumerate(rs_g[hdr + 1:], start=hdr + 2):
    lab = r[0].strip() if isinstance(r[0], str) else None
    if lab and lab.upper() in AREAS:
        t, dv = AREAS[lab.upper()]
        for j, y in enumerate(years):
            if isinstance(y, int):
                add("GINI_INE", t, dv, y, r[j], 4, f"11.3060103-rev25.xlsx hoja '{ws.title}' fila {i} ('{lab}'), columna {openpyxl.utils.get_column_letter(j+1)} (año {y})")

n_mod = notes(rs_mod, r"^\(1\)|^Metodolog")
n_ext = notes(rs_ext, r"^\(1\)|^Metodolog")
n_g = notes(rs_g, r"^El cálculo|^No se realizó")
cba = "La Canasta Básica Alimentaria (CBA) se calcula con base en la Encuesta de Presupuestos Familiares (EPF) 2015-2016."
epp = "Factores de expansión basados en las Estimaciones y Proyecciones de Población Revisión 2025."

def ine_ind(cod, nombre, unidad, temas, fname, ficha):
    indicadores.append({"codigo": cod, "nombre": nombre, "unidad": unidad, "frecuencia": "Anual", "temas": temas,
                        "fuente": "INE", "fichaMetodologica": ficha, "urlFuente": NUBE.format(INE_FILES[fname])})

def first_sentence(s):
    s = re.sub(r"^\(1\)\s*", "", s)
    return s.split(". ")[0].rstrip(".") + "."

ine_ind("POB_MOD", "Incidencia de pobreza moderada (FGT-0)", "%", ["Pobreza"], "09.3060101-rev25.xlsx",
        "Porcentaje de la población cuyo ingreso per cápita está por debajo de la línea de pobreza (INE: 'Incidencia de pobreza (FGT0)'; incluye a la población en pobreza extrema). "
        + first_sentence(n_mod[0]) + " " + first_sentence(n_mod[1]) + " " + cba + " Fuente: Encuesta de Hogares 2016-2025, Serie EPP Rev. 2025. "
        "Desagregación departamental: Cuadro 3.06.01.06 (" + NUBE.format(INE_FILES["10.3060106-rev25.xlsx"]) + ").")
ine_ind("POB_EXT", "Incidencia de pobreza extrema (FGT-0)", "%", ["Pobreza"], "07.3060102-rev25.xlsx",
        "Porcentaje de la población cuyo ingreso per cápita está por debajo de la línea de pobreza extrema (INE: 'Incidencia de pobreza extrema (FGT0)'). "
        + first_sentence(n_ext[0]) + " " + first_sentence(n_ext[1]) + " " + cba + " Fuente: Encuesta de Hogares 2016-2025, Serie EPP Rev. 2025. "
        "Desagregación departamental: Cuadro 3.06.01.07 (" + NUBE.format(INE_FILES["08.3060107-rev25.xlsx"]) + ").")
ine_ind("BRECHA_POB", "Brecha de pobreza moderada (FGT-1)", "%", ["Pobreza"], "09.3060101-rev25.xlsx",
        first_sentence(n_mod[1]) + " La brecha (α=1) mide la distancia promedio del ingreso de la población respecto de la línea de pobreza. "
        + first_sentence(n_mod[0]) + " Fuente: Encuesta de Hogares 2016-2025 (Cuadro 3.06.01.01), Serie EPP Rev. 2025.")
ine_ind("GINI_INE", "Índice de Gini del ingreso per cápita mensual", "Índice (0-1)", ["Desigualdad"], "11.3060103-rev25.xlsx",
        "Índice de Gini para el ingreso per cápita mensual del hogar, según área (Cuadro 3.06.01.03). " + " ".join(n_g) + " " + epp)

# ---------------- Banco Mundial ----------------
WB_URL = "https://api.worldbank.org/v2/country/BOL/indicator/{}?format=json&per_page=100&date=2008:2025"
WB_URL3 = "https://api.worldbank.org/v2/country/BOL/indicator/{}?source=3&format=json&per_page=100&date=2008:2025"

def sentences(txt, n=3):
    txt = " ".join(txt.split())
    parts = re.split(r"(?<=[a-záéíóúñ\)])\. (?=[A-ZÁÉÍÓÚ(])", txt)
    out = ". ".join(parts[:n])
    return out if out.endswith(".") else out + "."

WB = [  # code, cod, nombre, unidad, temas, decimales, ficha_override
    ("SI.POV.DDAY", "POB_INT_300", "Pobreza internacional (USD 3,00 por día, PPA 2021)", "% de la población", ["Pobreza"], 2, None),
    ("SL.UEM.TOTL.ZS", "DESEMPLEO", "Tasa de desempleo total (estimación modelada OIT)", "% de la fuerza laboral", ["Empleo"], 2, None),
    ("SL.UEM.1524.ZS", "DESEMPLEO_JUV", "Tasa de desempleo juvenil, 15-24 años (estimación modelada OIT)", "% de la fuerza laboral 15-24", ["Empleo"], 2, None),
    ("SP.POP.TOTL", "POBLACION", "Población total", "Personas", ["Demografía"], 0, None),
    ("SP.URB.TOTL.IN.ZS", "POB_URBANA", "Población urbana", "% de la población total", ["Demografía"], 2, None),
    ("SP.DYN.LE00.IN", "ESP_VIDA", "Esperanza de vida al nacer", "Años", ["Demografía", "Salud"], 2, None),
    ("SP.DYN.TFRT.IN", "FECUNDIDAD", "Tasa global de fecundidad", "Nacimientos por mujer", ["Demografía"], 2, None),
    ("SP.DYN.IMRT.IN", "MORT_INF", "Tasa de mortalidad infantil", "Por cada 1.000 nacidos vivos", ["Salud"], 2, None),
    ("SH.DYN.MORT", "MORT_MEN5", "Tasa de mortalidad de menores de 5 años", "Por cada 1.000 nacidos vivos", ["Salud"], 2, None),
    ("SE.ADT.LITR.ZS", "ALFABETIZACION", "Tasa de alfabetización de adultos (15 años y más)", "% de personas de 15 años y más", ["Educación"], 2, None),
    ("SE.XPD.TOTL.GD.ZS", "GASTO_EDUC", "Gasto público en educación", "% del PIB", ["Educación"], 2, None),
    ("NY.GDP.MKTP.CD", "PIB_USD", "Producto Interno Bruto (PIB)", "USD corrientes", ["Actividad económica"], 0, None),
    ("NY.GDP.MKTP.KD.ZG", "PIB_CREC", "Crecimiento del PIB real", "% anual", ["Actividad económica"], 2, None),
    ("NY.GDP.PCAP.CD", "PIB_PC", "PIB per cápita", "USD corrientes", ["Actividad económica"], 2, None),
    ("FP.CPI.TOTL.ZG", "INFLACION", "Inflación, precios al consumidor", "% anual", ["Precios"], 2, None),
    ("NE.EXP.GNFS.ZS", "EXPORT_PIB", "Exportaciones de bienes y servicios", "% del PIB", ["Sector externo"], 2, None),
    ("NE.IMP.GNFS.ZS", "IMPORT_PIB", "Importaciones de bienes y servicios", "% del PIB", ["Sector externo"], 2, None),
    ("BX.TRF.PWKR.DT.GD.ZS", "REMESAS_PIB", "Remesas personales recibidas", "% del PIB", ["Sector externo"], 2,
     "Las remesas personales comprenden las transferencias personales y la remuneración de empleados. Las transferencias personales son todas las transferencias corrientes en efectivo o en especie realizadas o recibidas por hogares residentes hacia o desde hogares no residentes; la remuneración de empleados es el ingreso de trabajadores fronterizos, de temporada y de corto plazo empleados en una economía donde no son residentes, y de residentes empleados por entidades no residentes. Los datos son la suma de ambas partidas según la sexta edición del Manual de Balanza de Pagos del FMI. (Traducción fiel del metadato del Banco Mundial.) Fuente primaria: estimaciones del personal del Banco Mundial sobre la base de datos de balanza de pagos del FMI."),
    ("BN.CAB.XOKA.GD.ZS", "CTA_CORRIENTE", "Saldo en cuenta corriente", "% del PIB", ["Sector externo"], 2, None),
    ("FI.RES.TOTL.CD", "RESERVAS", "Reservas internacionales totales (incluye oro)", "USD corrientes", ["Sector externo"], 0, None),
    ("DT.DOD.DECT.GN.ZS", "DEUDA_EXT_INB", "Deuda externa acumulada", "% del INB", ["Deuda pública"], 2, None),
    ("EN.GHG.CO2.PC.CE.AR5", "CO2_PC", "Emisiones de CO2 per cápita (excluye UTCUTS)", "t CO2e per cápita", ["Emisiones"], 2,
     "Emisiones anuales totales de dióxido de carbono (CO2), uno de los seis gases de efecto invernadero del Protocolo de Kioto, de los sectores agricultura, energía, residuos e industria, excluyendo uso de la tierra, cambio de uso de la tierra y silvicultura (UTCUTS/LULUCF), estandarizadas a valores de CO2 equivalente y divididas entre la población. Excluye los flujos de UTCUTS por su mayor incertidumbre. (Traducción fiel del metadato en inglés del Banco Mundial.)"),
    ("AG.LND.FRST.ZS", "BOSQUES", "Superficie forestal", "% de la superficie terrestre", ["Bosques y uso de suelo"], 2, None),
    ("EG.ELC.ACCS.ZS", "ELECTRICIDAD", "Acceso a la electricidad", "% de la población", ["Energía"], 2, None),
    ("SG.GEN.PARL.ZS", "MUJERES_PARL", "Escaños ocupados por mujeres en el parlamento nacional", "% de escaños", ["Participación política"], 2, None),
]
WB3 = [
    ("GOV_WGI_CC.EST", "WGI_CORRUPCION", "Control de la corrupción (estimación WGI)", "Índice (aprox. -2,5 a 2,5)", ["Gobernanza"], 2,
     "Control de la Corrupción (CC) recoge las percepciones sobre el grado en que el poder público se ejerce en beneficio privado, incluidas la pequeña y la gran corrupción, así como la captura del Estado por élites e intereses privados. Estimación de gobernanza del modelo de agregación (modelo de componentes no observados), en unidades de una distribución normal estándar, aproximadamente de -2,5 a 2,5; valores mayores corresponden a mejor gobernanza. (Traducción fiel del metadato del Banco Mundial, Worldwide Governance Indicators.)"),
    ("GOV_WGI_VA.EST", "WGI_VOZ", "Voz y rendición de cuentas (estimación WGI)", "Índice (aprox. -2,5 a 2,5)", ["Gobernanza"], 2,
     "Voz y Rendición de Cuentas (VA) recoge las percepciones sobre el grado en que los ciudadanos pueden participar en la elección de su gobierno, incluida la integridad electoral, y sobre los mecanismos de rendición de cuentas, reflejados en el acceso a la información, los órganos de control gubernamental y un panorama sólido de medios tradicionales y digitales. Estimación del modelo de agregación en unidades de una distribución normal estándar, aproximadamente de -2,5 a 2,5; valores mayores corresponden a mejor gobernanza. (Traducción fiel del metadato del Banco Mundial, Worldwide Governance Indicators.)"),
]

for lst, url in ((WB, WB_URL), (WB3, WB_URL3)):
    for code, cod, nombre, unidad, temas, nd, ficha in lst:
        f = RAW / "wb" / f"data_{code}.json"
        d = json.loads(f.read_text())
        for k, x in enumerate(d[1]):
            add(cod, "Nacional", "Bolivia", x["date"], x["value"], nd,
                f"raw/wb/data_{code}.json, elemento [1][{k}] (date={x['date']}, value={x['value']})")
        if ficha is None:
            m = json.loads((RAW / "wb" / f"metaes_{code}.json").read_text())[1][0]
            ficha = sentences(m["sourceNote"]) + " Fuente primaria: " + " ".join(m["sourceOrganization"].split())
            ficha = ficha.strip()
        indicadores.append({"codigo": cod, "nombre": nombre, "unidad": unidad, "frecuencia": "Anual", "temas": temas,
                            "fuente": "Banco Mundial", "fichaMetodologica": ficha, "urlFuente": url.format(code)})

# ---------------- CEPALSTAT ----------------
CEPAL_URL = "https://api-cepalstat.cepal.org/cepalstat/api/v1/indicator/{}/data?members=221&lang=es&format=json"

def cepal(ind_id, filtros, cod, nombre, unidad, temas, ficha):
    body = json.loads((RAW / "cepal" / f"data_{ind_id}_BOL.json").read_text())["body"]
    names = {m["id"]: m["name"] for dim in body["dimensions"] for m in dim["members"]}
    for k, r in enumerate(body["data"]):
        labs = {names.get(r[c]) for c in r if c.startswith("dim_")}
        if filtros <= labs:
            add(cod, "Nacional", "Bolivia", names[r["dim_29117"]], float(r["value"]), 2,
                f"raw/cepal/data_{ind_id}_BOL.json, body.data[{k}] (año {names[r['dim_29117']]}, value='{r['value']}', {sorted(filtros)})")
    indicadores.append({"codigo": cod, "nombre": nombre, "unidad": unidad, "frecuencia": "Anual", "temas": temas,
                        "fuente": "CEPAL", "fichaMetodologica": ficha, "urlFuente": CEPAL_URL.format(ind_id)})

m821 = json.loads((RAW / "cepal/meta_821.json").read_text())["body"]["metadata"]
m1240 = json.loads((RAW / "cepal/meta_1240.json").read_text())["body"]["metadata"]
m1246 = json.loads((RAW / "cepal/meta_1246.json").read_text())["body"]["metadata"]
cepal(821, {"Total ingresos tributarios", "Gobierno general"}, "ING_TRIB", "Ingresos tributarios del gobierno general (sin contribuciones sociales)",
      "% del PIB", ["Ingresos públicos"],
      m821["definition"] + " Cociente entre el monto de ingresos tributarios del año y el PIB del mismo año, ambos en moneda nacional a precios corrientes, multiplicado por 100 (metodología MEFP 2001 del FMI). Cobertura: gobierno general. Fuente primaria: Ministerio de Economía y Finanzas Públicas de Bolivia, vía CEPALSTAT (indicador 821).")
cepal(1246, {"Resultado global", "Gobierno general"}, "RES_FISCAL", "Resultado fiscal global del gobierno general",
      "% del PIB", ["Balance fiscal"],
      m1246["definition"] + " El resultado global es la diferencia entre ingresos totales y gastos totales del gobierno (superávit si es positivo, déficit si es negativo), expresada en porcentaje del PIB. Cobertura: gobierno general. Fuente: CEPALSTAT (indicador 1246) sobre la base de cifras oficiales del Ministerio de Economía y Finanzas Públicas.")
cepal(1240, {"Total deuda pública (clasificación por residencia)", "Sector público no financiero"}, "DEUDA_PUB", "Saldo de la deuda pública del sector público no financiero",
      "% del PIB", ["Deuda pública"],
      m1240["definition"] + " Saldo de deuda pública bruta (interna y externa, por residencia del acreedor) del sector público no financiero, en porcentaje del PIB a precios corrientes; se usa el tipo de cambio al 31 de diciembre de cada año. Fuente: CEPALSTAT (indicador 1240), sobre la base de cifras oficiales.")

# ---------------- catálogo ----------------
TEMAS = {"Pobreza": "Social", "Desigualdad": "Social", "Empleo": "Social", "Demografía": "Social", "Salud": "Social",
         "Educación": "Social", "Actividad económica": "Económica", "Precios": "Económica", "Sector externo": "Económica",
         "Ingresos públicos": "Fiscal", "Balance fiscal": "Fiscal", "Deuda pública": "Fiscal",
         "Emisiones": "Ambiental", "Bosques y uso de suelo": "Ambiental", "Energía": "Ambiental",
         "Participación política": "Política", "Gobernanza": "Política"}
cats = []
for c in TEMAS.values():
    if c not in cats:
        cats.append(c)

usados = {}
for v in valores:
    usados.setdefault(v["tipoDesagregacion"], [])
    if v["desagregacion"] not in usados[v["tipoDesagregacion"]]:
        usados[v["tipoDesagregacion"]].append(v["desagregacion"])
tipos = [{"nombre": "Nacional", "valores": ["Bolivia"]},
         {"nombre": "Área", "valores": ["Urbana", "Rural"]},
         {"nombre": "Departamento", "valores": list(DEPTOS.values())}]

out = {
    "generado": datetime.date.today().isoformat(),
    "categorias": [{"nombre": c} for c in cats],
    "temas": [{"nombre": t, "categoria": c} for t, c in TEMAS.items()],
    "fuentes": [
        {"nombre": "INE", "nombreCompleto": "Instituto Nacional de Estadística de Bolivia", "url": "https://www.ine.gob.bo"},
        {"nombre": "Banco Mundial", "nombreCompleto": "Banco Mundial – World Development Indicators / Worldwide Governance Indicators", "url": "https://data.worldbank.org"},
        {"nombre": "CEPAL", "nombreCompleto": "Comisión Económica para América Latina y el Caribe – CEPALSTAT", "url": "https://statistics.cepal.org"},
    ],
    "tiposDesagregacion": tipos,
    "indicadores": indicadores,
    "valores": sorted(valores, key=lambda v: (v["indicador"], v["tipoDesagregacion"], v["desagregacion"], v["anio"])),
}

# validación referencial
codes = {i["codigo"] for i in indicadores}
tv = {t["nombre"]: set(t["valores"]) for t in tipos}
temas = set(TEMAS)
assert len(codes) == len(indicadores)
for i in indicadores:
    assert set(i["temas"]) <= temas, i
    assert any(v["indicador"] == i["codigo"] for v in valores), f"sin valores: {i['codigo']}"
seen = set()
for v in valores:
    assert v["indicador"] in codes and v["desagregacion"] in tv[v["tipoDesagregacion"]], v
    k = (v["indicador"], v["tipoDesagregacion"], v["desagregacion"], v["anio"])
    assert k not in seen, k
    seen.add(k)

(D / "catalogo.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
(D / "trazabilidad.json").write_text(json.dumps([{"indicador": k[0], "tipo": k[1], "desagregacion": k[2], "anio": k[3], "origen": o} for k, o in trace.items()], ensure_ascii=False, indent=1), encoding="utf-8")
yrs = [v["anio"] for v in valores]
print(len(cats), "categorías", len(TEMAS), "temas", len(indicadores), "indicadores", len(valores), "valores", min(yrs), "-", max(yrs))
for i in indicadores:
    ys = sorted({v["anio"] for v in valores if v["indicador"] == i["codigo"]})
    n = sum(1 for v in valores if v["indicador"] == i["codigo"])
    print(f"  {i['codigo']:15s} {i['fuente']:13s} {n:4d} valores {ys[0]}-{ys[-1]}")
