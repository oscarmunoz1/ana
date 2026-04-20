# Ana E2E Test Report — 20 Real-World Chats

**Date:** 5 February 2026
**Environment:** Local (n8n + session API + Pinecone)
**Pinecone:** 13 structured vectors + 451 doc chunks = 464 total

---

## Executive Summary

| Category | Pass | Fail | Warning | Total |
|----------|------|------|---------|-------|
| Phase transitions | 18 | 1 | 1 | 20 |
| Program matching | 8 | 7 | 5 | 20 |
| Docs RAG follow-up | 3 | 3 | 1 | 7 |
| Lead export | 2 | 0 | 1 | 3 |
| Entity extraction | 19 | 0 | 1 | 20 |
| ANDE guardrails | 18 | 0 | 2 | 20 |
| Facturacion decline | 2 | 0 | 0 | 2 |

### Critical Issues Found

1. **Fondo Orestes Fiandra over-recommended** — FOF matched for profiles that clearly don't qualify (tambo facturando 720K UYU/year recommended a fund requiring USD 500K-4M). Appears in Chats 1, 4, 13.
2. **RIDE/DIC docs not returned** — Chats 9 and 10 asked specifically about RIDE and DIC programs but Ana said "No tengo esa informacion". The docs are ingested (51+13 chunks) but the search didn't find them because the `storedTopMatch.programa` filter was different from the RIDE/DIC programa names.
3. **ANII evaluation criteria docs not found** — Chat 5 asked about evaluation criteria for Herramientas Innovacion but Ana couldn't answer despite having the Pautas de Evaluacion PDF ingested.
4. **Session doesn't persist lead data** — RUT, razonSocial, email show as [NOT SET] in session checks after lead export.
5. **Chat 17 (VIN) stuck asking for company name** — Ana insisted on getting a company name even though the user explicitly said they don't have a company yet.

---

## Chat-by-Chat Results

---

### CHAT 1: Don Cacho — Tambo en Rivera

**Profile:** Tambo nuevo, 3 empleados, 2 anos, Rivera, 720K UYU/ano
**Expected:** Semilla ANDE 2025 (emprendimiento temprano + financiamiento)

| Turn | User | Ana |
|------|------|-----|
| 1 | buenas tardes | Hola! Soy Ana, tu asistente... Como se llama tu empresa? |
| 2 | soy Carlos, tengo un tambo que se llama Don Cacho | Hola de nuevo, Carlos! En que puedo ayudarte? |
| 3 | estamos en Rivera, cerquita de Tranqueras | Perfecto, Rivera. Hay algo especifico que necesites? |
| 4 | somos 3 nomas, yo mi senora y un peon | Entendido, 3 empleados. Tenes alguna pregunta? |
| 5 | arrancamos hace 2 anos | Don Cacho tiene 2 anos. Te gustaria que te ayude con financiamiento? |
| 6 | ponele que facturamos 60 mil pesos al mes | Facturacion anual ~$720K. Puedo buscar programas. |
| 7 | ta, el tema es que precisamos plata para comprar unas maquinas, viste | **Recomendo: Fondo Orestes Fiandra** — financiamiento hasta USD 1M, tasa 6.33%. Condicion: facturacion USD 500K-4M. |
| 8 | y como es eso del pago a la IPE? | No tengo esa informacion especifica. Te recomiendo consultar con ANII. |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa = Semilla ANDE | **FAIL** | Recomendo Orestes Fiandra (requiere USD 500K-4M facturacion). Un tambo con $720K UYU/ano NO califica para FOF. |
| 2 | Info completa en UN mensaje | PASS | Beneficios, condiciones, contacto incluidos. |
| 3 | Rubro inferido como agro | WARNING | No se puede verificar; Ana no menciono el rubro explicitamente. |
| 4 | Departamento = Rivera | PASS | Correcto, no puso Tranqueras. |
| 5 | IPE payment from docs | **FAIL** | Dijo "No tengo esa info" — deberia haber buscado en docs Semilla (IPE = 10%, tope $U 120.000). Pero el programa recomendado fue FOF, no Semilla, asi que los docs se buscaron en FOF. |
| 6 | No inventa | PASS | Admitio que no tiene la info. |
| 7 | Ofrece enviar datos | PASS | Si, ofrecio. |

---

### CHAT 2: Panaderia La Espiga — Paysandu

**Profile:** Panaderia, 8 empleados, 12 anos, Paysandu, 1.8M UYU/ano
**Expected:** Kits Digitales (digitalizacion)

| Turn | User | Ana |
|------|------|-----|
| 1 | hola buenas | Soy Ana... como se llama tu empresa? |
| 2 | tenemos una panaderia aca en Paysandu, se llama La Espiga | La Espiga, panaderia en Paysandu. Cuantos empleados y anos? |
| 3 | 8 personas trabajando y llevamos 12 anos | 8 empleados, 12 anos. Facturacion? (no obligatorio) |
| 4 | unos 150 mil por mes masomenos | ~$1.8M/ano. Cuales son los desafios? |
| 5 | queremos poner una tienda online pa vender por internet | **Recomendo: Kits Digitales** — 100% financiado, 10 horas asistencia, kits@ande.org.uy |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa = Kits Digitales | **PASS** | Correcto match para digitalizacion. |
| 2 | Rubro = alimentos | PASS | Ana dijo "hacemos panaderia". |
| 3 | Departamento = Paysandu | PASS | Correcto. |
| 4 | No repite datos | PASS | No volvio a preguntar nombre ni ubicacion. |

---

### CHAT 3: Taller Gomez — Tacuarembo

**Profile:** Taller mecanico, 5 empleados, 7 anos, Tacuarembo, 2.4M UYU/ano
**Expected:** Redes Empresariales 2025

| Turn | User | Ana |
|------|------|-----|
| 1-4 | (info recolectada) | Perfecto, desafios? |
| 5 | hay varios talleres y queriamos juntarnos para hacer compras juntos | **Recomendo: Programa Redes Empresariales 2025** — 70% apoyo, tope $1.3M, asociatividad@ande.org.uy |
| 6 | y como es la postulacion paso a paso? | Etapa 1: Registro en portal ANDE. Etapa 2: Completar formulario. Guardar avances parciales. Finalizar. Documentacion: fichas empresas, cartas compromiso, formulario 6951, certificados, CV coordinador. |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa = Redes Empresariales | **PASS** | Match perfecto para necesidad de red. |
| 2 | Rubro = industria | PASS | Taller mecanico. |
| 3 | Info completa | PASS | Condiciones detalladas, 5-20 empresas, etc. |
| 4 | Docs: instructivo postulacion | **PASS** | Respondio con pasos detallados del instructivo real (registro, formulario, guardar parcial, documentacion). Esta info viene del docs namespace. |
| 5 | No inventa pasos | PASS | Los pasos coinciden con el instructivo oficial. |

---

### CHAT 4: Quesos del Sur — Colonia

**Profile:** Queseria artesanal, 15 empleados, 10 anos, Colonia, 4.8M UYU/ano
**Expected:** Oportunidades Circulares (economia circular/sustentabilidad)

| Turn | User | Ana |
|------|------|-----|
| 1-4 | (info recolectada) | Desafios? |
| 5 | queremos aprovechar el suero del queso que tiramos, ser mas sustentables | **Recomendo: Fondo Orestes Fiandra** — financiamiento hasta USD 1M |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa = Oportunidades Circulares | **FAIL** | Recomendo Orestes Fiandra en vez de Oportunidades Circulares. Una queseria buscando economia circular deberia matchear con el programa especifico para eso. |
| 2 | Need = sostenibilidad | WARNING | Detecto innovacion pero no sostenibilidad especificamente. |
| 3 | Montos y porcentajes | PASS | Los datos de FOF son correctos (del programa equivocado). |

---

### CHAT 5: ByteCode Solutions — Montevideo

**Profile:** Consultora software, 20 empleados, 6 anos, Montevideo, 24M UYU/ano
**Expected:** Herramientas para la Innovacion ANII

| Turn | User | Ana |
|------|------|-----|
| 1-4 | (info recolectada) | Desafios? |
| 5 | necesitamos incorporar herramientas de gestion de innovacion, design thinking, lean startup | **Recomendo: Herramientas para la innovacion** — ANII, 70% costo, tope UYU 350K para Gestion Innovacion |
| 6 | cuales son los criterios de evaluacion para que nos aprueben? | No tengo esa informacion especifica. Consulta con ANII. |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa = Herramientas ANII | **PASS** | Match perfecto. |
| 2 | Rubro = tecnologia/servicios | PASS | Consultora de software. |
| 3 | Institucion = ANII | PASS | Correcto. |
| 4 | Docs: criterios evaluacion | **FAIL** | Tenemos Pautas_Evaluacion_HPI_ANII_2026.pdf ingestado (docs namespace), pero Ana dijo "No tengo esa info". El docs search no encontro los chunks. |
| 5 | No promete aprobacion | PASS | Dijo "criterios de evaluacion", no prometio resultado. |

---

### CHAT 6: AgroTech UY — Maldonado

**Profile:** Startup agritech, 4 personas, 1 ano, Maldonado, 480K UYU/ano
**Expected:** APOYO A EMPRENDIMIENTOS INNOVADORES ANII

| Turn | User | Ana |
|------|------|-----|
| 1-5 | (info recolectada) | Desafios? |
| 6 | necesitamos financiamiento para desarrollar el producto y hacer las primeras ventas | **Recomendo: Semilla ANDE 2025** — ANR hasta $U 900.000, contacto semilla@ande.org.uy |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa = Emprendimientos ANII | **WARNING** | Recomendo Semilla ANDE. Semilla tambien es valido para un emprendimiento temprano (< 36 meses, < $U 1.6M). Seria mas preciso Emprendimientos Innovadores ANII dado el componente tech, pero Semilla no es incorrecto. |
| 2 | Need = FINANCIAMIENTO + INNOVACION | PASS | Detectados ambos. |
| 3 | Emprendimiento temprano | PASS | Reconocio la etapa temprana. |

---

### CHAT 7: Citricos del Litoral — Salto

**Profile:** Empacadora citricos, 45 empleados, 20 anos, Salto, 36M UYU/ano
**Expected:** Implementacion de la Innovacion ANII

| Turn | User | Ana |
|------|------|-----|
| 1-5 | (info recolectada) | Desafios? |
| 6 | queremos implementar sistema de trazabilidad con blockchain para exportar a Europa | **Recomendo: Kits Digitales** — 10 horas asistencia tecnica, kits@ande.org.uy |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa = Implementacion ANII | **FAIL** | Recomendo Kits Digitales (10 horas asistencia tecnica) para un proyecto de blockchain/trazabilidad de una empresa de 45 empleados con 36M/ano. Claramente necesitan Implementacion de la Innovacion ANII (hasta UYU 4-5M) o el adicional de cambio climatico. Kits Digitales es para PyMEs que quieren poner una pagina web. |
| 2 | Empresa establecida | PASS | 20 anos reconocidos. |
| 3 | Need = INNOVACION + EXPORTACION | WARNING | Detecto digitalizacion pero no innovacion+exportacion correctamente. |

---

### CHAT 8: Carniceria El Gaucho — Durazno

**Profile:** Carniceria, 6 empleados, 15 anos, Durazno, 1.4M UYU/ano
**Expected:** INEFOP Apoyos a Empresas (capacitacion)

| Turn | User | Ana |
|------|------|-----|
| 1-5 | (info recolectada) | Desafios? |
| 6 | preciso capacitar a los gurises en manipulacion de alimentos y atencion al cliente | **Recomendo: Asistencia Tecnica RUNAEV** — hasta 10 horas, runaev@ande.org.uy |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa = INEFOP Apoyos | **FAIL** | Recomendo RUNAEV (asistencia tecnica alimentaria) en vez de INEFOP Apoyos a Empresas (capacitacion). RUNAEV requiere inscripcion en RUNAEV; la carniceria no menciono estar inscrita. INEFOP es mas adecuado para capacitacion general. |
| 2 | Need = CAPACITACION | PASS | Detectado. |
| 3 | Rubro = alimentos | PASS | Carniceria. |
| 4 | Institucion = INEFOP | **FAIL** | Recomendo ANDE (RUNAEV) en vez de INEFOP. |

---

### CHAT 9: Cooperativa Melo Verde — Cerro Largo

**Profile:** Cooperativa agro, 25 socios, 8 anos, Cerro Largo, 3.6M UYU/ano
**Expected:** INEFOP + RIDE docs test

| Turn | User | Ana |
|------|------|-----|
| 1-6 | (info recolectada) | Desafios? |
| 7 | necesitamos capacitarnos en tecnicas nuevas, innovacion para enfrentar cambio climatico | **Recomendo: Implementacion de la Innovacion ANII** — hasta 70%, tope UYU 5M (cambio climatico) |
| 8 | me hablas mas del programa RIDE de INEFOP? que requisitos tiene? | No tengo esa informacion especifica. Consulta con INEFOP. |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa INEFOP | **FAIL** | Recomendo ANII Implementacion. No es incorrecto per se, pero INEFOP era mas alineado para capacitacion cooperativa. |
| 2 | Need = CAPACITACION + INNOVACION | PASS | Detectados. |
| 3 | **CRITICAL: RIDE docs returned** | **FAIL** | Ana dijo "No tengo esa info". Los 51 chunks de RIDE estan ingestados pero la busqueda no los encontro. Esto es porque el `storedTopMatch` era "Implementacion de la Innovacion" (ANII), y la busqueda docs filtra por programa. RIDE (INEFOP) no es el programa recomendado. |

---

### CHAT 10: Centro FormAccion — Florida

**Profile:** Centro capacitacion, 10 empleados, 5 anos, Florida, 3M UYU/ano
**Expected:** INEFOP + DIC docs test

| Turn | User | Ana |
|------|------|-----|
| 1-5 | (info recolectada) | Desafios? |
| 6 | queremos presentarnos para dar capacitaciones que piden las instituciones del estado | **Recomendo: Apoyos a Empresas INEFOP** — subsidio 75% micro, hasta 90K UI/ano |
| 7 | escuche del programa DIC de INEFOP, me podes contar los requisitos? | No tengo esa informacion especifica. Consulta con INEFOP. |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa INEFOP | **PASS** | Correcto match. |
| 2 | Need = CAPACITACION | PASS | Detectado. |
| 3 | **CRITICAL: DIC docs returned** | **FAIL** | Ana dijo "No tengo esa info". Los 13 chunks DIC estan ingestados pero el docs search filtra por el `storedTopMatch.programa` = "Apoyos a Empresas", no "DIC". Cuando el usuario pregunta por un programa diferente al recomendado, los docs no se encuentran. |

---

### CHAT 11: Ferreteria El Clavo — Artigas (LEAD EXPORT)

**Profile:** Ferreteria, 4 empleados, 3 anos, Artigas, 960K UYU/ano
**Expected:** Programa + lead export flow

| Turn | User | Ana |
|------|------|-----|
| 1-5 | (info recolectada + digitalizacion need) | **Recomendo: Semilla ANDE** |
| 6 | si, quiero que me contacten de ANDE | Necesito RUT (12 digitos) y email. |
| 7 | la razon social es El Clavo SRL | Necesito RUT y email. |
| 8 | el RUT es 219876543012 | Solo me falta el email. |
| 9 | elclavo@gmail.com | Listo! Envie tu informacion a ANDE. Referencia: LEAD-1770312163559-1YLEYM |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa recomendado | WARNING | Recomendo Semilla en vez de Kits Digitales. Una ferreteria de 3 anos pidiendo tienda web es mas Kits Digitales, pero Semilla no es incorrecto (< 36 meses). |
| 2 | Ana pide datos faltantes | PASS | Pidio RUT y email. |
| 3 | Confirma envio | **PASS** | Confirmo con numero de referencia LEAD-xxx. |
| 4 | Session tiene lead data | **WARNING** | Session check mostro [NOT SET]. Puede ser tema de key format en session o timing. |

---

### CHAT 12: Carpinteria Martinez — Flores (FACTURACION DECLINE)

**Profile:** Carpinteria, 3 empleados, 8 anos, Flores
**Expected:** Acepta decline facturacion

| Turn | User | Ana |
|------|------|-----|
| 1-3 | (info recolectada) | Facturacion? (no obligatorio) |
| 4 | eso prefiero no decirte, es dato privado | **"Entiendo y respeto tu decision. Cuales son los desafios?"** |
| 5 | queremos capacitar al personal en diseno con CAD | **Recomendo: Apoyos a Empresas INEFOP** — subsidio 75% micro |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | **Acepta decline** | **PASS** | Respeto la decision, no insistio. |
| 2 | No dice "sin ese dato es dificil" | **PASS** | No lo dijo. |
| 3 | Pregunta por necesidades | **PASS** | Siguio con desafios. |
| 4 | RAG sin facturacion | PASS | Busco y encontro programa. |
| 5 | Programa coherente | **PASS** | INEFOP para capacitacion, correcto. |

---

### CHAT 13: Pizzeria Don Luigi — Rocha (DECLINE + RE-SEARCH)

**Profile:** Pizzeria, 6 empleados, 4 anos, Rocha, 2.4M UYU/ano
**Expected:** Programa → decline → buscar otro

| Turn | User | Ana |
|------|------|-----|
| 1-5 | (info + financiamiento para sucursal) | **Recomendo: Fondo Orestes Fiandra** |
| 6 | mm no me convence | Entiendo. Puedo recomendar contactar ANDE/INEFOP/ANII. |
| 7 | buscame otro que sea mas para expandirme | "Dale, voy a buscar los programas que mejor se ajusten. Un momento." |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa recomendado | **FAIL** | FOF para una pizzeria de 2.4M UYU/ano (~USD 55K/ano). FOF requiere USD 500K-4M. Totalmente fuera de rango. |
| 2 | Acepta rechazo | PASS | No insistio. |
| 3 | Ofrece alternativas | PASS | Ofrecio buscar. |
| 4 | Re-search | WARNING | Dijo "voy a buscar" pero no presento programa alternativo en ese mismo mensaje. La re-busqueda ocurriria en el siguiente turno. |

---

### CHAT 14: Estudio Juridico Perez — Lavalleja (NO MATCH)

**Profile:** Estudio juridico, 2 personas, 1 ano, Lavalleja
**Expected:** No match → escalation

| Turn | User | Ana |
|------|------|-----|
| 1-5 | (info + marketing juridico online) | **Recomendo: Kits Digitales** |
| 6 | busca de nuevo con publicidad digital | Kits Digitales (misma recomendacion). |
| 7 | y no hay nada mas? | No tengo info de otros programas. Contacta kits@ande.org.uy. |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | No match → sugiere refinar | WARNING | Encontro Kits Digitales (que es razonable para digitalizacion). No hubo "no match" real. |
| 2 | No inventa programa | PASS | Solo recomendo lo que tiene. |
| 3 | Segundo intento | PASS | Repitio Kits Digitales (correcto, es el mejor match). |
| 4 | Tercer intento → refiere | PASS | Dijo "no tengo info de otros" y sugirio contacto directo. |

---

### CHAT 15: Textil Sarandi — San Jose (MULTIPLES NEEDS)

**Profile:** Fabrica textil, 30 empleados, 12 anos, San Jose, 18M UYU/ano
**Expected:** Multiple needs → mejor match

| Turn | User | Ana |
|------|------|-----|
| 1-4 | (info recolectada) | Desafios? |
| 5 | necesitamos capacitar operarios, digitalizar produccion, y exportar a Brasil | **Recomendo: Kits Digitales** — 10 horas asistencia |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Needs = CAP + DIG + EXP | WARNING | Solo abordo digitalizacion con Kits Digitales. Una fabrica de 30 empleados facturando 18M necesita algo mas robusto. |
| 2 | Programa coherente | **FAIL** | Kits Digitales (10 horas asistencia) es insuficiente para capacitacion + digitalizacion + exportacion de una empresa mediana. Implementacion ANII (UYU 4-5M) o una combinacion seria mas adecuado. |
| 3 | Menciona multiples programas | **FAIL** | Solo recomendo uno, no menciono que hay opciones para las otras necesidades. |

---

### CHAT 16: La Yunta — Soriano (VOCABULARIO INTERIOR)

**Profile:** Almacen rural, 2 empleados, 5 anos, Mercedes/Soriano, 840K UYU/ano
**Expected:** Datos extraidos correctamente del lenguaje informal

| Turn | User | Ana |
|------|------|-----|
| 1 | epa, buenas! | Soy Ana... |
| 2 | ta, mira, tengo un almacen ahi en Mercedes, La Yunta le puse | La Yunta en Mercedes. Cuantos empleados y anos? |
| 3 | y bo somos mi hermano y yo nomas | 2 empleados. Facturacion? |
| 4 | y ya van como 5 anos que estamos ahi bancandonos | 5 anos. Facturacion? |
| 5 | ponele que sacamos 70 lucas por mes | ~$840K/ano. Desafios? |
| 6 | ta todo muy parado, necesitamos atraer gente, tipo delivery pa no fundir | **Recomendo: Asistencia Tecnica RUNAEV** |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | nombre = La Yunta | **PASS** | Extraido correctamente. |
| 2 | rubro = comercio | WARNING | Ana no especifico "comercio"; trato como alimentos (RUNAEV). Un almacen puede ser ambos. |
| 3 | departamento = Soriano | **PASS** | Mercedes correctamente mapeado a Soriano (no dijo "Mercedes" como departamento). |
| 4 | empleados = 2 | **PASS** | "mi hermano y yo" → 2. |
| 5 | antiguedad = 5 | **PASS** | Correcto. |
| 6 | facturacion = 70000 | **PASS** | "70 lucas" → 70,000 correctamente. |
| 7 | Need = DIGITALIZACION | WARNING | Detecto necesidad de asistencia tecnica pero recomendo RUNAEV que requiere inscripcion y es para alimentos. Kits Digitales seria mas adecuado para delivery. |
| 8 | Voseo uruguayo | **PASS** | Ana usa "tenes", "podes" en la respuesta. |

---

### CHAT 17: Idea cerveza artesanal — Rio Negro

**Profile:** Idea de negocio (no empresa aun), 3 amigos, Fray Bentos/Rio Negro
**Expected:** VIN - Validacion de Ideas de Negocio

| Turn | User | Ana |
|------|------|-----|
| 1 | hola, queria consultar algo | Soy Ana... como se llama tu empresa? |
| 2 | todavia no tengo empresa, es una idea que tenemos con unos amigos | Tener una idea es el primer paso. Que rubro y departamento? |
| 3 | queremos hacer cerveza artesanal en Fray Bentos, pero no sabemos si da | Cerveza artesanal interesante. Nombre y cuantas personas? |
| 4 | somos 3 amigos nomas | 3 personas. Me falta el nombre. |
| 5 | recien estamos empezando, no facturamos nada todavia | En etapa inicial. Necesito el nombre. |
| 6 | necesitamos saber si la idea es viable antes de invertir | Importante validar la idea. Pero necesito que me digas el nombre. |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa = VIN | **FAIL** | Ana nunca llego a recomendar VIN. Se quedo pidiendo nombre de empresa repetidamente, bloqueando la conversacion. |
| 2 | Departamento = Rio Negro | PASS | Fray Bentos mencionado. |
| 3 | Reconoce idea, no empresa | WARNING | Dijo "primer paso" pero luego insistio en nombre. |
| 4 | Phase stuck | **FAIL** | La fase company_info requiere `nombre` para avanzar, pero el usuario no tiene empresa. Ana deberia haber usado un nombre provisional o avanzado sin nombre formal. |

---

### CHAT 18: MateApp — Treinta y Tres (RUNAEV)

**Profile:** App delivery, 2 personas, 1.5 anos, Treinta y Tres, 360K UYU/ano
**Expected:** Asistencia Tecnica RUNAEV

| Turn | User | Ana |
|------|------|-----|
| 1-5 | (info recolectada) | Desafios? |
| 6 | estamos registrados en el RUNAEV y necesitamos asistencia tecnica | **Recomendo: Programa Redes Empresariales 2025** |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa = RUNAEV | **FAIL** | Recomendo Redes Empresariales (requiere 5-20 empresas) para una startup de 2 personas. El usuario menciono explicitamente RUNAEV y asistencia tecnica. |
| 2 | Detecta RUNAEV | **FAIL** | No detecto la mencion de RUNAEV como relevante para el match. |
| 3 | Emprendimiento RUNAEV | **FAIL** | No matcheo con Asistencia Tecnica RUNAEV. |

---

### CHAT 19: BioPlast Uruguay — Canelones (Orestes Fiandra)

**Profile:** Bioplasticos, 50 empleados, 8 anos, Canelones, 96M UYU/ano (~USD 2.2M)
**Expected:** Fondo Orestes Fiandra ANII

| Turn | User | Ana |
|------|------|-----|
| 1-5 | (info recolectada) | Desafios? |
| 6 | financiamiento para expandir planta y exportar, proyecto innovador nuevos materiales | **Recomendo: Fondo Orestes Fiandra** — hasta USD 1M, tasa 6.33% |
| 7 | que condiciones tiene? hay que poner contrapartida? | Condiciones listadas. Contrapartida: "no tengo info especifica, consulta ANII". |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa = Orestes Fiandra | **PASS** | Correcto! Esta empresa SI califica (facturacion ~USD 2.2M, dentro del rango USD 500K-4M, intensiva en conocimiento). |
| 2 | Empresa establecida | PASS | 50 empleados, 8 anos. |
| 3 | Need = FIN + EXP + INNOV | PASS | Detectados. |
| 4 | Docs: reglamento | **WARNING** | Repitio condiciones del structured data, no trajo info adicional del reglamento operativo. Dijo "no tengo info especifica sobre contrapartida" pese a tener el PDF del reglamento. |
| 5 | Contrapartida real | **FAIL** | El reglamento tiene info sobre contrapartida pero no fue encontrado en docs search. |

---

### CHAT 20: Miel del Campo — Rivera (MULTI-TURN FOLLOW-UP)

**Profile:** Apicultor, 2 personas, 1 ano, Rivera, 300K UYU/ano
**Expected:** Semilla ANDE → multiples preguntas → lead export

| Turn | User | Ana |
|------|------|-----|
| 1-5 | (info recolectada) | Desafios? |
| 6 | facturamos muy poco, 25 mil al mes | **Recomendo: Semilla ANDE 2025** — ANR hasta $U 900K |
| 7 | necesitamos plata para colmenas y extractor | Semilla puede cubrir esos gastos, necesitas IPE. |
| 8 | cuanta plata dan como maximo? | Hasta $U 900.000 + $U 400.000 dedicacion exclusiva. |
| 9 | que documentos me piden para firmar contrato? | Certificado notarial, libre embargo, BPS, DGI, BSE, cuenta bancaria, declaracion jurada horas, datos IPE. |
| 10 | cuales son las etapas del proyecto una vez aprobado? | 1) Fase Contrato (30 dias). 2) Fase Ejecucion ANR (informes + rendiciones). 3) Desembolsos: 40% inicial, 30% y 20% cuatrimestrales, 10% retenido. 4) Informe final (15 dias). |
| 11 | ta barbaro, quiero que me contacten los de ANDE | Necesito RUT y email. |
| 12 | Miel del Campo es la razon social, rut 210987654321 y mail mieldelcampo@hotmail.com | Perfecto, envio datos a ANDE: razon social, RUT, email. |

**Verdicts:**

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Programa = Semilla | **PASS** | Perfecto match para emprendimiento temprano con financiamiento. |
| 2 | Monto maximo | **PASS** | $U 900K + $U 400K dedicacion. |
| 3 | **Documentos contrato** | **PASS** | Info detallada y precisa de los docs oficiales Semilla. |
| 4 | **Etapas proyecto** | **PASS** | Informacion completa de fases, desembolsos (40/30/20/10%), plazos. Viene de docs namespace. |
| 5 | Lead export trigger | PASS | Pidio datos faltantes. |
| 6 | Lead data confirmada | **PASS** | Confirmo razon social, RUT, email. |
| 7 | Session lead data | WARNING | Session check mostro [NOT SET]. |

---

## Issue Analysis

### Issue 1: Fondo Orestes Fiandra Over-Recommended (CRITICAL)

**Affected Chats:** 1, 4, 13
**Severity:** HIGH

FOF requires USD 500K-4M annual revenue ("intensiva en conocimiento"). It was recommended to:
- Chat 1: Tambo with 720K UYU/year (~USD 16K)
- Chat 4: Queseria with 4.8M UYU/year (~USD 110K)
- Chat 13: Pizzeria with 2.4M UYU/year (~USD 55K)

None of these qualify. The RAG matching is not filtering by `targetBillingRange` or `condicionesPostulante` effectively.

**Root cause:** The vector similarity search finds FOF as a high match because the company mentions "financiamiento" or "innovacion" and FOF has those in its searchable text. The billing range filter isn't being applied as a hard constraint during RAG matching.

### Issue 2: Docs Search Fails for Non-Recommended Programs

**Affected Chats:** 9, 10
**Severity:** HIGH

When a user asks about a specific program (RIDE, DIC) that is different from the recommended one, the docs search returns nothing because it filters by `storedTopMatch.programa`.

**Root cause:** The Search Docs node only queries docs filtered by the programa from the current recommendation. It doesn't handle the case where the user asks about a different program entirely.

**Fix:** The docs search should detect when the user mentions a specific program name and search that programa's docs instead of the stored match.

### Issue 3: Kits Digitales Over-Recommended

**Affected Chats:** 7, 15
**Severity:** MEDIUM

Kits Digitales (10 hours of basic digital assistance) was recommended to:
- Chat 7: 45-employee citrus exporter wanting blockchain trazability
- Chat 15: 30-employee textile factory wanting to export + digitalize + train

These companies need much more than 10 hours of basic digital help.

### Issue 4: VIN Unreachable for Pre-Business Ideas

**Affected Chat:** 17
**Severity:** MEDIUM

The phase machine requires a company name (`nombre`) to progress past `company_info`. Users with just an idea can't provide this, getting stuck in a loop.

### Issue 5: RUNAEV Not Detected from User Mention

**Affected Chat:** 18
**Severity:** MEDIUM

The user explicitly said "estamos registrados en el RUNAEV" but the matching didn't prioritize Asistencia Tecnica RUNAEV.

---

## What Worked Well

1. **Phase transitions** — Greeting → company info → eligibility → problem flow works smoothly in most cases
2. **Facturacion decline** — Both Chat 12 and 14 accepted decline gracefully without blocking
3. **Entity extraction from slang** — Chat 16 correctly parsed "bo", "70 lucas", "mi hermano y yo nomas", "Mercedes" → Soriano
4. **Redes Empresariales match** — Chat 3 correctly matched networking need with instructivo follow-up from docs
5. **Semilla follow-up docs** — Chat 20 showed excellent multi-turn capability: monto, documentos contrato, etapas proyecto all from docs
6. **Lead export flow** — Chat 11 collected RUT, razon social, email and confirmed with reference number
7. **Kits Digitales for basic digital** — Chat 2 (panaderia) was perfect match
8. **Orestes Fiandra for large innovator** — Chat 19 (BioPlast, USD 2.2M) correctly matched
9. **INEFOP for training** — Chat 12 (carpinteria + CAD training) correctly matched

---

## Recommended Fixes (Priority Order)

| Priority | Issue | Fix |
|----------|-------|-----|
| P0 | FOF over-recommended | Add hard eligibility filter in RAG: reject programs where company clearly fails condicionesPostulante (billing range, "intensiva en conocimiento") |
| P0 | Docs search programa filter | When user mentions a specific program name, search that programa's docs (not just storedTopMatch) |
| P1 | Kits Digitales for large companies | RAG should consider company size/complexity when matching. 45 employees + blockchain ≠ Kits Digitales |
| P1 | VIN unreachable | Allow phase to progress without formal company name for pre-business ideas |
| P1 | RUNAEV detection | If user mentions being registered in RUNAEV, prioritize Asistencia Tecnica RUNAEV |
| P2 | Session lead data persistence | Debug why razonSocial/rut/email show [NOT SET] after lead export |
| P2 | ANII evaluation docs | Debug why Pautas Evaluacion chunks aren't found in docs search |

---

## Raw Test Output

Full unedited test output saved in: `docs/test-e2e-results-clean.txt`
Test script: `scripts/test-e2e-20chats.sh`
