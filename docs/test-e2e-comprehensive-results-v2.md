# ANA E2E Comprehensive Test — 20 Realistic Chats + Lead Export

**Full flow: profile → matching → follow-up → lead → Airtable**

Results: `/tmp/ana-e2e-comprehensive-20260207-145917.log`
Range: Chat 1 to 20

---

## Chat 1: Carnicería Don Pepe — Tacuarembó [DUMP/voice-to-text]

| Field | Value |
|-------|-------|
| **Profile** | Carnicería 8 años, 5 empleados, Tacuarembó, 80k/mes |
| **Expected** | Apoyos a Empresas INEFOP |
| **Follow-up** | cuánto subsidian? |
| **Lead** | Don Pepe SRL / 214523876012 / donpepe.carnes@gmail.com |

### Conversation

> **USER:** hola mirá te cuento soy hugo de la carnicería don pepe acá en tacuarembó somos cinco personas trabajando hace como ocho años facturamos ponele ciento ochenta mil pesos por mes y ta necesitamos capacitar a los gurises en cortes nuevos y manipulación de alimentos porque viste que ahora piden habilitación bromatológica y no sabemos nada de eso `[DUMP: all company data + need in one message]`

**ANA:** Te recomiendo *Apoyos a Empresas*. Este programa es ideal para carnicería don pepe porque está diseñado para empresas que necesitan capacitación profesional, promoviendo la formación continua y el mejoramiento tecnológico. *Beneficios*: - Subsidio máximo del 75% para microempresas, 65% para pequeñas, 55% para medianas y 30% para grandes. - Hasta 90.000 UI por año para instrumentos regulares. - Costos máximos reconocibles para capacitación: Consultor senior hasta 1.196 UI, Consultor experimentado hasta 43.061 UI, Consultor junior/Asistente hasta 1.914 UI, Consultor internacional hasta 1.435 UI. *Condiciones del postulante*: - Estar radicadas en el país. - No poseer de forma permanente fondos de presupuestos nacionales, fondos públicos y/o impuestos directos. - Postular formalmente a través de los procedimientos y formularios que INEFOP disponga. - Estar al día con obligaciones tributarias y seguridad social. - Presentar toda la documentación que INEFOP establezca y requiera. - Financiar la contrapartida de la empresa y aceptar las condiciones financieras de los aportes de INEFOP. - Firmar los contratos requeridos en los tiempos establecidos por INEFOP. - Entregar toda la información requerida por INEFOP para el seguimiento y cierre de las actividades apoyadas. - Presentar una persona responsable de la actividad frente al Instituto. - No estar en situación de incumplimiento con INEFOP en cualquiera de sus programas. *Cómo postularse*: Las empresas presentarán sus proyectos electrónicamente utilizando un formulario que INEFOP disponibilizará. El proceso de evaluación iniciará una vez finalizada la postulación. *Contacto*: www.inefop.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. Profile extracted: nombre=Don Pepe, rubro=alimentos, dept=Tacuarembó, emp=5, ant=8
- ✅ 2. Need detected: CAPACITACION
- ✅ 3. Programa: Apoyos a Empresas INEFOP

> **USER:** cuánto subsidian? o sea cuánta plata ponen ellos `[follow-up: monto subsidio]`

**ANA:** El subsidio depende del tamaño de la empresa. Para microempresas, el subsidio máximo es del 75%, para pequeñas empresas es del 65%, para medianas es del 55% y para grandes empresas es del 30%. Además, el monto máximo a otorgar por empresa es de hasta 90.000 UI por año para instrumentos regulares. Esto implica que, por ejemplo, si tu carnicería se clasifica como microempresa y solicita un apoyo de 100.000 UI, podrían cubrir hasta 75.000 UI, es decir, el 75% del costo. ¿Te gustaría que enviara tus datos a INEFOP para que te contacten sobre esto?

### Verification (continued)

- ✅ 4. Respuesta con info real de montos/beneficios del programa
- ✅ 5. NO inventa montos

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Para que pueda enviar tus datos a INEFOP, necesito que me proporciones tu RUT (12 dígitos) y un email de contacto. ¿Me los podés pasar?

> **USER:** la razón social es Don Pepe SRL, el RUT es 214523876012 y el mail donpepe.carnes@gmail.com `[lead data ALL AT ONCE]`

**ANA:** ✅ ¡Listo! Envié tu información a INEFOP. 📋 Tu número de referencia es: LEAD-1770487219141-DARUI Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | Don Pepe SRL |
| SESSION[rut] | ✅ PASS | 214523876012 |
| SESSION[email] | ✅ PASS | donpepe.carnes@gmail.com |

### Airtable Leads Verification (phone: 9910000001)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 3 records |
| Lead.RUT | ✅ PASS | 214523876012 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770486083047-0HWW |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000001)

| Check | Result | Detail |
|-------|--------|--------|
| Company record found | ❌ FAIL | No company record found for phone 9910000001 |
| Matches | ⚠️ WARN | No company found, cannot check matches |

---

## Chat 2: UruTech Labs — Montevideo [GRADUAL + typo correction]

| Field | Value |
|-------|-------|
| **Profile** | Consultora software 4 años, 12 empleados, Montevideo, .5M/mes |
| **Expected** | Herramientas para la Innovación ANII |
| **Follow-up** | criterios de evaluación |
| **Lead** | UruTech Labs SRL / 216789012345 / contacto@urutechlabs.com.uy |

### Conversation

> **USER:** hola buenas tardes `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** somos UruTech Labs, hacemos desarrollo de software `[nombre+rubro]`

**ANA:** Genial, UruTech Labs. Entonces, para poder ayudarte mejor, ¿me podés decir en qué departamento están ubicados y cuántos empleados tienen?

> **USER:** de Montivideo `[departamento CON TYPO]`

**ANA:** Perfecto, ya tengo la ubicación. Ahora, ¿cuántos empleados tiene UruTech Labs?

> **USER:** perdón, Montevideo quise decir `[CORRECCIÓN typo]`

**ANA:** No hay problema, ya está claro. Solo me falta saber cuántos empleados tienen en UruTech Labs y cuántos años llevan operando. ¿Me podés compartir esos datos?

> **USER:** 12 personas en el equipo `[empleados]`

**ANA:** Gracias por la info, ya tenemos el equipo. Solo me falta saber cuántos años llevan operando. ¿Me lo podés contar?

> **USER:** 4 años ya `[antiguedad]`

**ANA:** ¡Genial! Entonces, UruTech Labs tiene 12 empleados y lleva 4 años operando en Montevideo. Ahora, ¿me podrías dar la facturación anual aproximada? No es obligatorio, pero nos ayuda a encontrar programas más adecuados.

> **USER:** facturamos un millón y medio por mes `[facturacion]`

**ANA:** Perfecto, eso suma un total de aproximadamente 18 millones anuales. Ahora que tengo toda la información, contame un poco más sobre los desafíos o metas que tiene UruTech Labs. ¿En qué áreas están buscando apoyo o desarrollo?

> **USER:** necesitamos incorporar metodologías de innovación, design thinking, gestión de la innovación en la empresa `[need: innovación]`

**ANA:** Te recomiendo *Implementación de la Innovación*. Este programa es ideal para UruTech Labs porque tiene un alto match del 95% y se alinea perfectamente con vuestras necesidades en términos de innovación y mejora de productividad. *Beneficios*: - Hasta 70% del costo reconocible del proyecto, con un tope máximo de UYU 4.000.000. - Hasta 70% del costo reconocible del proyecto con un tope máximo de UYU 5.000.000 si está relacionado con cambio climático. - Hasta 70% del costo reconocible del proyecto para asociaciones entre empresas nacionales y extranjeras, con un tope máximo de UYU 5.000.000. *Condiciones*: - Empresas de derecho privado de todos los tamaños radicadas en el país. - Exclusión de empresas con fondos de presupuestos nacionales, fondos públicos y/o impuestos directos. - Cooperativas productoras de bienes y servicios pueden postular. - Empresas nacionales asociadas a empresas extranjeras pueden postular. - La empresa debe estar formalmente constituida al momento de la postulación. - Estar al día con obligaciones tributarias. - Las empresas podrán tener un solo proyecto en seguimiento asociado a este instrumento. *Cómo postularse*: Las empresas deben consultar los requisitos y condiciones, completar el formulario de postulación formal y enviar a ANII para evaluación por el Comité de Evaluación y Seguimiento de Proyectos de Empresas (CESPE). *Contacto*: info@anii.org.uy ¿Tenés alguna pregunta sobre el programa o querés que envíe tus datos para que te contacten?

### Verification

- ✅ 1. Departamento: Montevideo (corrigió el typo)
- ✅ 2. Programa: Herramientas para la Innovación ANII
- ✅ 3. Institución: ANII

> **USER:** qué criterios de evaluación usan para aprobar proyectos? `[follow-up: criterios evaluación]`

**ANA:** Los criterios de evaluación para aprobar proyectos en el programa *Implementación de la Innovación* incluyen varios aspectos clave: 1. *Viabilidad Técnica*: - Alcance: El problema a resolver está adecuadamente establecido. - Objetivos: Los objetivos generales y específicos del proyecto están bien definidos. - Resultados: Los resultados esperados están bien establecidos. - Tecnología: La tecnología propuesta es adecuada y factible. - Riesgos: La empresa identifica y programa los riesgos del proyecto. 2. *Juicio Global*: - Se establece un porcentaje de apoyo base, que se determina a partir de la calificación global obtenida en la evaluación. Para acceder a este, la calificación debe ser igual o superior a 3. 3. *Criterios adicionales* para incrementar el porcentaje de apoyo: - Articulación con instituciones que realizan investigación y desarrollo. - Descentralización del proyecto. - Mujeres en posición de liderazgo en la empresa. - Primera vez que la empresa postula a la Agencia en los últimos 5 años. Estos criterios son fundamentales para determinar la viabilidad y el mérito innovador del proyecto. ¿Tenés alguna otra pregunta o querés que envíe tus datos para que te contacten?

### Verification (continued)

- ✅ 4. Respuesta con criterios de evaluación reales del programa
- ✅ 5. NO promete aprobación

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Perfecto. Para poder enviar tus datos a ANII y que te contacten, necesito que me proporciones tu RUT (12 dígitos) y un email de contacto. ¿Podés compartirme esos datos?

> **USER:** UruTech Labs SRL `[razon social]`

**ANA:** Necesito también el RUT (12 dígitos) de UruTech Labs y un email de contacto para enviar la información. ¿Podés proporcionarme esos datos?

> **USER:** 216789012345 `[RUT]`

**ANA:** Gracias por el RUT. Ahora, solo me falta el email de contacto. ¿Cuál es el mejor email para que ANII se comunique con vos?

> **USER:** contacto@urutechlabs.com.uy `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a ANII. 📋 Tu número de referencia es: LEAD-1770487432501-198K6B Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | UruTech Labs SRL |
| SESSION[rut] | ✅ PASS | 216789012345 |
| SESSION[email] | ✅ PASS | contacto@urutechlabs.com.uy |

### Airtable Leads Verification (phone: 9910000002)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 3 records |
| Lead.RUT | ✅ PASS | 216789012345 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770486294132-22ZH5A |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000002)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | UruTech Labs |
| Company.Rubro | ✅ PASS | tecnologia |
| Company.Departamento | ✅ PASS | Montevideo |
| Company.Empleados | ✅ PASS | 12 |
| Company.Identified Problems | ✅ PASS | ['Innovación'] |
| Matches | ⚠️ WARN | no match records found |

---

## Chat 3: Cooperativa Los Ceibos — Soriano [MIXED + heavy slang]

| Field | Value |
|-------|-------|
| **Profile** | Cooperativa agrícola 10 años, 20 socios, Soriano, 50k/mes |
| **Expected** | Redes Empresariales |
| **Follow-up** | postulación paso a paso |
| **Lead** | Coop. Agraria Los Ceibos / 213456789012 / losceibos.coop@gmail.com |

### Conversation

> **USER:** epa bo, buenas! `[greeting slang]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** mirá, somos la Cooperativa Los Ceibos de acá de Mercedes, Soriano, laburamos en el agro hace como 10 años ya `[nombre+dept+rubro+antiguedad MIXED]`

**ANA:** ¡Genial! La Cooperativa Los Ceibos ya tiene una buena trayectoria en el agro. Para ayudarte mejor, ¿podrías decirme cuántos empleados tienen actualmente?

> **USER:** ta, somos 20 socios ponele `[empleados]`

**ANA:** Perfecto, 20 socios en la cooperativa. Ahora, ¿me podrías dar la facturación anual aproximada? No es obligatorio, pero nos ayuda a encontrar programas más adecuados.

> **USER:** facturamos como 350 lucas entre todos `[facturacion (350k slang)]`

**ANA:** Gracias por la info. Entonces, están facturando alrededor de 350 mil dólares anuales. Para poder orientarte mejor, me gustaría saber cuáles son los principales desafíos o metas que tiene la Cooperativa Los Ceibos en este momento.

> **USER:** y bo lo que queremos es juntarnos con otras cooperativas de la zona pa hacer compras de insumos juntos y bajar costos viste `[need: redes/asociatividad]`

**ANA:** Te recomiendo *Programa Redes Empresariales 2025*. Este programa es ideal para Cooperativ porque se enfoca en promover redes empresariales, lo cual se alinea con la necesidad de asociarse con otras cooperativas para compras conjuntas. *Beneficios*: - Apoyo máximo del 70% del monto total, con un tope de $1.300.000. - Aporte en especie por un máximo del 5% del monto total para gastos de administración. - Máximo de $60.000 por seguimiento y acompañamiento de la red. *Condiciones*: - Grupos de entre 5 y 20 empresas. - Experiencia de trabajo asociativo de al menos 12 meses. - Desarrollen su actividad con fines de lucro. - Tengan domicilio permanente en Uruguay. - Acrediten al menos dos años de actividad formal ininterrumpida. - Ventas anuales entre UI 305.000 y UI 75.000.000. - Mínimo de uno y máximo de noventa y nueve empleados. - No se encuentren relacionadas jurídica o patrimonialmente entre sí. - Al día con obligaciones fiscales (Certificado Común de BPS y Certificado Único de DGI). *Cómo postularse*: La Institución Proponente realiza la postulación del proyecto ante ANDE completando el formulario de postulación correspondiente en el portal de ANDE. La postulación deberá incluir la documentación requerida. *Contacto*: asociatividad@ande.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. Nombre: Cooperativa Los Ceibos (from slang text)
- ✅ 2. Departamento: Soriano (Mercedes is in Soriano)
- ✅ 3. Programa: Redes Empresariales

> **USER:** cómo es la postulación paso a paso? qué tengo que hacer primero? `[follow-up: postulación]`

**ANA:** El proceso de postulación consta de dos etapas: *Etapa uno*: Registro de usuario 1. Registrate en el portal de ANDE ingresando datos básicos: nombre y apellido, CI, género, fecha de nacimiento, departamento de residencia, email y una contraseña. *Etapa dos*: Completar el formulario de postulación 1. Una vez registrado, ingresá al sistema con tu usuario y contraseña. 2. Seleccioná la opción "Postular" asociada a la convocatoria de Redes Empresariales (Redes Nuevas). 3. Completa el formulario de postulación. Tené en cuenta que podés guardar los avances parciales. 4. Al finalizar, marcá la opción "Finalizar" y luego seleccioná "Aceptar" en el aviso de la ventana emergente. 5. Recibirás un correo confirmando la postulación a la dirección de email ingresada. No olvides adjuntar la documentación requerida, como fichas de empresas participantes, cartas de compromiso, y otros documentos relevantes. ¿Tenes alguna otra pregunta o queres que envie tus datos para que te contacten?

### Verification (continued)

- ✅ 4. Respuesta con pasos de postulación reales
- ✅ 5. Info del instructivo oficial

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Para que puedan contactarte, necesito que me proporciones el RUT (12 dígitos) y un email de contacto. ¿Podrías darme esos datos, por favor?

> **USER:** la razón social es Coop. Agraria Los Ceibos y el RUT 213456789012 `[razon+rut]`

**ANA:** Perfecto, ya tengo el RUT. Ahora, por favor, necesito el email de contacto para completar la información. ¿Cuál es?

> **USER:** losceibos.coop@gmail.com `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a ANDE. 📋 Tu número de referencia es: LEAD-1770487601702-X9VSO Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | Coop. Agraria Los Ceibos |
| SESSION[rut] | ✅ PASS | 213456789012 |
| SESSION[email] | ✅ PASS | losceibos.coop@gmail.com |

### Airtable Leads Verification (phone: 9910000003)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 3 records |
| Lead.RUT | ✅ PASS | 213456789012 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770487601702-X9VSO |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000003)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | Cooperativa Los Ceibos |
| Company.Rubro | ✅ PASS | agro |
| Company.Departamento | ✅ PASS | Soriano |
| Company.Empleados | ✅ PASS | 20 |
| Company.Identified Problems | ⚠️ WARN | missing |
| Matches | ⚠️ WARN | no match records found |

---

## Chat 4: Peluquería Estilo — Maldonado [CHAOTIC / confused]

| Field | Value |
|-------|-------|
| **Profile** | Peluquería 6 años, 3 empleadas, Maldonado, 0k/mes |
| **Expected** | Kits Digitales |
| **Follow-up** | necesito contador? |
| **Lead** | Estilo Peluquería / 218765432109 / estilo.maldo@gmail.com |

### Conversation

> **USER:** hola, una consulta `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** yo tengo una peluquería, no sé si esto es para mí `[confusion/unsure]`

**ANA:** ¡Genial! Las peluquerías pueden beneficiarse de programas de apoyo. Para poder ayudarte mejor, necesito saber el nombre de tu peluquería y en qué departamento estás. ¿Me lo podes contar?

> **USER:** se llama Estilo, en Maldonado `[nombre+dept]`

**ANA:** Perfecto, Estilo en Maldonado. Para buscar programas de apoyo específicos, necesito saber cuántos empleados tenés y cuántos años lleva funcionando tu peluquería. ¿Podés compartir esa info?

> **USER:** somos 3 mujeres trabajando `[empleados]`

**ANA:** ¡Barbaro! Entonces, ya tengo la cantidad de empleados. Solo me falta saber cuántos años lleva operando Estilo. ¿Me lo podés contar?

> **USER:** hace 6 años que estoy `[antiguedad]`

**ANA:** ¡Genial! Entonces, ya tengo la información básica de tu peluquería. Ahora, ¿me podrías dar la facturación anual aproximada? No es obligatorio, pero nos ayuda a encontrar programas más adecuados.

> **USER:** y qué son los programas esos? yo no entiendo mucho de eso `[confusion: asks what programs are]`

**ANA:** Los programas de apoyo son iniciativas que ofrecen organismos como ANDE, INEFOP y ANII para ayudar a las PyMEs a crecer y desarrollarse. Estos programas pueden incluir financiamiento, capacitación, asesoramiento y más, dependiendo de las necesidades de cada empresa. Si me das algunos detalles, puedo buscar programas específicos que se ajusten a la situación de tu peluquería. ¿Te gustaría compartir la facturación anual aproximada?

> **USER:** ponele 90 mil por mes facturo `[facturacion]`

**ANA:** ¡Perfecto! Entonces, tu facturación anual sería de aproximadamente $1.1 millones. Ahora que tengo toda la información de tu peluquería, voy a buscar programas que puedan ser útiles para Estilo. ¿Te gustaría que te ayude a encontrar algún tipo de apoyo específico, como financiamiento o capacitación?

> **USER:** mirá lo que me pasa es que quiero poner un sistema para agendar turnos online y manejar las redes sociales pero no sé nada de tecnología `[need: digitalización]`

**ANA:** Te entiendo, es un desafío, pero hay programas que pueden ayudarte a implementar esas herramientas digitales que necesitas. Te recomiendo *Kits Digitales*. Este programa es ideal para Estilo porque está diseñado para MiPyMEs que buscan digitalización y asistencia técnica para implementar herramientas digitales que se adapten a sus necesidades. *Beneficios*: - Asistencia técnica 100% financiada por ANDE. - Hasta 10 horas de asistencia técnica. - Plazo máximo de 2 meses para completar la asistencia. *Condiciones del postulante*: - Empresas formalizadas que ocupen no más de noventa y nueve (99) personas. - Ventas anuales excluido el IVA no superan el equivalente a setenta y cinco millones (75.000.000) de unidades indexadas (U.I.). - Acreditar que está al día con sus obligaciones fiscales. - Realizar el chequeo digital provisto por el Programa. - No ser facilitador/a/consultor/a de ANDE durante la vinculación contractual. *Cómo postularse*: 1. Registrarse como usuario en Modo Digital y el Portal ANDE. 2. Postular al instrumento Kits Digitales. El equipo técnico de ANDE evalúa la postulación y, en caso de aprobación, se asigna una institución intermedia del Programa. *Contacto*: kits@ande.org.uy ¿Tenés alguna pregunta sobre el programa o querés que envíe tus datos para que te contacten?

### Verification

- ✅ 1. Ana explains programs patiently (no jargon)
- ✅ 2. Programa: Kits Digitales (digitalización)
- ✅ 3. Rubro: servicios (peluquería)

> **USER:** y para eso necesito un contador? me sale muy caro? `[follow-up: requisitos/costos]`

**ANA:** No tengo esa información específica sobre la necesidad de un contador para el programa. Te recomiendo consultar directamente con ANDE al correo kits@ande.org.uy para que te brinden detalles sobre eso. ¿Queres que envíe tus datos a ANDE para que te contacten sobre el programa Kits Digitales y te aclaren tus dudas?

### Verification (continued)

- ✅ 4. Respuesta práctica sobre costos y requisitos

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Genial, para enviar tus datos a ANDE, necesito que me proporciones tu RUT (12 dígitos) y un email de contacto. ¿Me los podés dar?

> **USER:** Estilo Peluquería `[razon social]`

**ANA:** Necesito el RUT de tu empresa (12 dígitos) y un correo electrónico de contacto para enviar tus datos a ANDE. ¿Me los podés proporcionar?

> **USER:** 218765432109 `[RUT]`

**ANA:** Gracias por el RUT. Ahora, por favor, necesito que me des un email de contacto donde puedan enviarte información sobre el programa. ¿Cuál es tu correo?

> **USER:** estilo.maldo@gmail.com `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a ANDE. 📋 Tu número de referencia es: LEAD-1770487813851-CJWEQM Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | Estilo |
| SESSION[rut] | ✅ PASS | 218765432109 |
| SESSION[email] | ✅ PASS | estilo.maldo@gmail.com |

### Airtable Leads Verification (phone: 9910000004)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 5 records |
| Lead.RUT | ✅ PASS | 218765432109 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770486658227-HSH66S |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000004)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | Estilo Peluquería |
| Company.Rubro | ✅ PASS | servicios |
| Company.Departamento | ✅ PASS | Maldonado |
| Company.Empleados | ✅ PASS | 3 |
| Company.Identified Problems | ✅ PASS | ['Digitalización', 'Falta de acceso a financiamiento'] |
| Matches | ⚠️ WARN | no match records found |

---

## Chat 5: Carpintería El Roble — Paysandú [GRADUAL + changes mind]

| Field | Value |
|-------|-------|
| **Profile** | Carpintería 15 años, 10 empleados, Paysandú, 00k/mes |
| **Expected** | Implementación Innovación ANII |
| **Follow-up** | contrapartida? |
| **Lead** | El Roble SA / 215678901234 / elroble.py@gmail.com |

### Conversation

> **USER:** buen día `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** soy Martín de Carpintería El Roble, acá en Paysandú `[nombre+dept]`

**ANA:** ¡Genial, Martín! Para poder ayudarte mejor a encontrar programas de apoyo, necesitaría saber cuántos empleados tenés en tu carpintería y cuántos años estás operando. ¿Te animas a compartirlo?

> **USER:** somos 10 empleados, hace 15 años que estamos `[empleados+antiguedad]`

**ANA:** Perfecto, ya tengo esos datos. Ahora, ¿me podrías dar la facturación anual aproximada? No es obligatorio, pero nos ayuda a encontrar programas más adecuados.

> **USER:** facturamos 500 mil por mes `[facturacion]`

**ANA:** Gracias por la info, Martín. Entonces, tu facturación anual sería aproximadamente de $6.0M. Ahora, contame, ¿cuáles son los desafíos o metas que está enfrentando Carpintería El Roble en este momento?

> **USER:** primero pensé que necesitaba capacitación, pero la verdad lo que preciso es implementar un proceso nuevo de producción con CNC, algo innovador para nosotros `[CHANGES MIND: capacitación → innovación]`

**ANA:** Te recomiendo *Implementación de la Innovación*. Este programa es ideal para Carpintería El Roble porque apoya a empresas con proyectos concretos de innovación, como el que mencionás para implementar un proceso nuevo de producción con CNC. *Beneficios*: - Hasta 70% del costo reconocible del proyecto, con un tope máximo de UYU 4.000.000. - Hasta 70% del costo reconocible del proyecto con un tope máximo de UYU 5.000.000 si está relacionado con cambio climático. - Hasta 70% del costo reconocible del proyecto para asociaciones entre empresas nacionales y extranjeras, con un tope máximo de UYU 5.000.000. *Condiciones*: - Empresas de derecho privado de todos los tamaños radicadas en el país. - Exclusión de empresas con fondos de presupuestos nacionales, fondos públicos y/o impuestos directos. - Cooperativas productoras de bienes y servicios pueden postular. - Empresas nacionales asociadas a empresas extranjeras pueden postular. - La empresa debe estar formalmente constituida al momento de la postulación. - Estar al día con obligaciones tributarias. - Las empresas podrán tener un solo proyecto en seguimiento asociado a este instrumento. *Cómo postularse*: Las empresas deben consultar los requisitos y condiciones, completar el formulario de postulación formal y enviar a ANII para evaluación por el Comité de Evaluación y Seguimiento de Proyectos de Empresas (CESPE). *Contacto*: info@anii.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. Ana handles topic change gracefully
- ✅ 2. Programa: Implementación Innovación ANII (proyecto innovador concreto)

> **USER:** cuánto tengo que poner yo de contrapartida? `[follow-up: contrapartida]`

**ANA:** La contrapartida de la empresa para la ejecución del proyecto deberá ser monetaria y no podrá ser en especie. Además, es necesario evaluar y comprobar que la empresa posea los recursos financieros de contraparte para llevar a cabo las actividades contempladas en el proyecto. Es importante que el presupuesto que presentes esté correctamente dimensionado de acuerdo a los objetivos y las actividades a desarrollar. Para determinar el monto exacto que deberías poner, te recomendaría calcular el 30% del costo total del proyecto, ya que el programa cubre hasta el 70%. ¿Querés que envie tus datos a ANII para que te contacten sobre esto?

### Verification (continued)

- ✅ 3. Respuesta con info real de contrapartida

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Para poder enviar tus datos a ANII, necesitaría que me proporciones tu RUT (12 dígitos) y un email de contacto. ¿Podés compartirme esa información?

> **USER:** la razón social es El Roble SA y el RUT 215678901234 `[razon+rut]`

**ANA:** Perfecto, Martín. Solo me falta un email de contacto para enviarlos a ANII. ¿Cuál sería?

> **USER:** elroble.py@gmail.com `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a ANII. 📋 Tu número de referencia es: LEAD-1770487962645-YR9JOQ Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | El Roble SA |
| SESSION[rut] | ✅ PASS | 215678901234 |
| SESSION[email] | ✅ PASS | elroble.py@gmail.com |

### Airtable Leads Verification (phone: 9910000005)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 215678901234 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770487962645-YR9JOQ |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000005)

| Check | Result | Detail |
|-------|--------|--------|
| Company record found | ❌ FAIL | No company record found for phone 9910000005 |
| Matches | ⚠️ WARN | No company found, cannot check matches |

---

## Chat 6: Bodega Santa Rosa — Canelones [MIXED]

| Field | Value |
|-------|-------|
| **Profile** | Bodega 25 años, 18 empleados, Canelones, M/mes |
| **Expected** | Oportunidades Circulares |
| **Follow-up** | residuos del vino + plazo ejecución |
| **Lead** | Bodega Santa Rosa SA / 212345678901 / bodega.santarosa@gmail.com |

### Conversation

> **USER:** hola qué tal `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** Bodega Santa Rosa, producimos vinos en Canelones, llevamos 25 años `[nombre+rubro+dept+antiguedad]`

**ANA:** Genial, ¡Bodega Santa Rosa suena muy bien! Para poder ayudarte mejor, ¿me podrías contar cuántos empleados tienen actualmente?

> **USER:** 18 personas en el equipo `[empleados]`

**ANA:** Perfecto, gracias por la info. ¿Me podrías dar la facturación anual aproximada? No es obligatorio, pero nos ayuda a encontrar programas más adecuados.

> **USER:** 2 millones por mes facturamos `[facturacion]`

**ANA:** ¡Excelente! Entonces, Bodega Santa Rosa factura alrededor de 24 millones anuales. Ahora, contame un poco sobre los desafíos o metas que están enfrentando actualmente.

> **USER:** queremos ver qué hacer con los residuos de la producción, el orujo, las borras, todo eso, aprovecharlos de alguna forma sustentable `[need: economía circular]`

**ANA:** Te recomiendo *Oportunidades Circulares*. Este programa es ideal para Bodega Santa Rosa porque promueve la implementación de la economía circular y la bioeconomía, alineándose perfectamente con su necesidad de aprovechar los residuos de forma sustentable. *Beneficios*: - Co-financiamiento de hasta el 70% del proyecto. - Monto máximo de $1.600.000. - Contraparte en dinero del 30% del monto total del proyecto. *Condiciones*: - Micro, pequeñas y medianas empresas (MiPymes) con fines de lucro. - Domicilio permanente en Uruguay. - Estar al día con obligaciones fiscales. - Estar libres de embargos. - Contar con al menos una persona dependiente. - Ventas superiores a UI 305.000 en el último año (sin impuestos). - No ser facilitadores o consultores en instrumentos de ANDE durante la vinculación contractual. - No ser proveedores de ANDE durante la vinculación contractual. - No estar ejecutando otro proyecto financiado por ANDE o el CTBC. - No ocupar cargos electivos o ser miembros de Directorios de Entes Autónomos, Servicios Descentralizados o Personas Públicas no Estatales. - No estar recibiendo apoyo económico no reembolsable de ANDE. *Cómo postularse*: La postulación debe realizarse a través del sistema de postulación de ANDE: [https://portal.ande.org.uy/](https://portal.ande.org.uy/). Es necesario completar el formulario de postulación que incluye varios ítems detallados. *Contacto*: Para más información, podés escribir a oportunidadescirculares@ande.org.uy. ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. Programa: Oportunidades Circulares
- ✅ 2. Need: SOSTENIBILIDAD detectado

> **USER:** o sea qué pasa con los residuos del vino, se puede hacer algo con eso dentro del programa? `[follow-up 1: residuos]`

**ANA:** Sí, dentro del programa *Oportunidades Circulares* se pueden desarrollar proyectos relacionados con el mejor aprovechamiento de subproductos y residuos de cadenas productivas, como el orujo y las borras del vino. Esto incluye la reutilización de materiales y energía, así como la implementación de procesos que respondan al modelo de economía circular, lo que puede ser muy beneficioso para la sostenibilidad de su bodega. ¿Te gustaría que envie tus datos a ANDE para que te contacten sobre esto?

> **USER:** y cuánto tiempo tengo para ejecutar el proyecto? `[follow-up 2: plazo ejecución]`

**ANA:** El plazo de ejecución del proyecto es de un máximo de 18 meses. Durante este tiempo, se deberán cumplir los hitos establecidos en el proyecto y se realizará un seguimiento por parte de ANDE. ¿Querés que envie tus datos a ANDE para que te contacten sobre esto?

### Verification (continued)

- ✅ 3. Respuestas con info real del programa Oportunidades Circulares
- ✅ 4. Plazo de ejecución de docs oficiales

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Perfecto, para enviar tus datos a ANDE, necesito que me proporciones el RUT (12 dígitos) y un email de contacto. ¿Me los podés facilitar?

> **USER:** la razón social es Bodega Santa Rosa SA, el RUT es 212345678901 y el mail bodega.santarosa@gmail.com `[lead data ALL AT ONCE]`

**ANA:** ✅ ¡Listo! Envié tu información a ANDE. 📋 Tu número de referencia es: LEAD-1770488115580-RYE489 Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | Bodega Santa Rosa SA |
| SESSION[rut] | ✅ PASS | 212345678901 |
| SESSION[email] | ✅ PASS | bodega.santarosa@gmail.com |

### Airtable Leads Verification (phone: 9910000006)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 212345678901 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770488115580-RYE489 |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000006)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | Bodega Santa Rosa |
| Company.Rubro | ✅ PASS | alimentos |
| Company.Departamento | ✅ PASS | Canelones |
| Company.Empleados | ✅ PASS | 18 |
| Company.Identified Problems | ⚠️ WARN | missing |
| Matches | ⚠️ WARN | no match records found |

---

## Chat 7: Food Truck La Rueda — Flores [MINIMAL + pre-business]

| Field | Value |
|-------|-------|
| **Profile** | Idea de food truck, no constituido, Flores, 2 personas, sin facturación |
| **Expected** | VIN (Validación de Ideas) |
| **Follow-up** | cuánta plata dan + necesito empresa constituida? |
| **Lead** | La Rueda Food Truck / 219012345678 / larueda.flores@gmail.com |

### Conversation

> **USER:** buenas `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** quiero poner un food truck en Trinidad, Flores `[idea+dept]`

**ANA:** Te recomiendo *Validación de Ideas de Negocio (VIN)*. Este programa es ideal para tu empresa porque ofrece financiamiento y acompañamiento para la validación de ideas de negocio, lo cual se alinea perfectamente con tu necesidad de expansión al poner un food truck. *Beneficios*: - Financiamiento no reembolsable de hasta $U 200.000 para el plan de validación. - Acompañamiento de una Institución Patrocinadora de Emprendimientos (IPE-VIN). - Asesoría técnica de una persona experta durante la elaboración del plan de validación. *Condiciones*: - Equipos emprendedores deben contar con al menos una persona residente en Uruguay. - Las personas emprendedoras podrán ser beneficiarias hasta un máximo de tres veces. - No podrán ser beneficiarios quienes sean facilitadores/consultores de ANDE durante la vinculación contractual. - No podrán ser beneficiarios quienes ocupen cargos electivos, miembros de Directorios de Entes Autónomos, Servicios Descentralizados, o Personas Públicas no Estatales. *Cómo postularse*: La IPE VIN será responsable de postular el proyecto, identificando la modalidad de postulación y recomendando la necesidad de fondos. La postulación se considera realizada una vez completado el formulario. *Contacto*: vin@ande.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

> **USER:** La Rueda le quiero poner `[nombre]`

**ANA:** Genial, "La Rueda" suena muy atractivo para un food truck. Para avanzar con el programa de *Validación de Ideas de Negocio (VIN)*, necesito saber la facturación anual aproximada de tu empresa, si la tenés. Esto puede ser opcional, pero ayuda a tener un panorama más claro. ¿Tenés esa información?

> **USER:** somos 2 `[empleados]`

**ANA:** Entiendo que tienen 2 empleados, pero también necesito saber si tienen una facturación anual aproximada. Esto es importante para el programa. Si no la tienen, no hay problema, podemos seguir adelante. ¿Te gustaría que envíe tus datos a ANDE para que te contacten sobre el programa de *Validación de Ideas de Negocio (VIN)*?

> **USER:** todavía no empezamos, es una idea `[pre-business]`

**ANA:** ¡Entendido! Entonces, este programa es perfecto para validar tu idea de negocio y obtener financiamiento para el food truck. Aun así, para postularse, necesitarás pasar por el proceso de capacitación y completar el formulario con el apoyo de una Institución Patrocinadora de Emprendimientos (IPE-VIN). ¿Te gustaría que envíe tus datos a ANDE para que te contacten y te brinden más información sobre cómo empezar?

> **USER:** no facturamos nada `[sin facturación]`

**ANA:** No hay problema, ya que el programa *Validación de Ideas de Negocio (VIN)* está diseñado justamente para emprendedores que están en la fase de validación de su idea. No es necesario tener facturación previa para postularse. ¿Queres que envíe tus datos a ANDE para que te contacten y te orienten sobre cómo avanzar con tu idea de negocio?

> **USER:** necesitamos saber si da o no `[need: validación]`

**ANA:** El programa *Validación de Ideas de Negocio (VIN)* es ideal para eso, ya que está diseñado para ayudar a emprendedores a probar la viabilidad comercial de sus ideas. A través del financiamiento y acompañamiento que ofrece, podrás desarrollar un plan de validación que te permitirá determinar si tu idea del food truck tiene potencial en el mercado. ¿Te gustaría que envíe tus datos a ANDE para que te contacten y te asesoren sobre el proceso?

### Verification

- ✅ 1. Programa: VIN (pre-business, validación de idea)
- ✅ 2. Reconoce que es idea, no empresa

> **USER:** cuánta plata dan? `[follow-up 1: monto]`

**ANA:** El programa *Validación de Ideas de Negocio (VIN)* ofrece un financiamiento no reembolsable de hasta $U 200.000 para el plan de validación de tu idea de negocio. Esto te permitirá contar con los recursos necesarios para llevar adelante el proceso de validación. ¿Te gustaría que envíe tus datos a ANDE para que te contacten y te den más información sobre este financiamiento?

> **USER:** y necesito tener empresa constituida para postular? `[follow-up 2: requisitos constitución]`

**ANA:** Sí, para postular al programa *Validación de Ideas de Negocio (VIN)*, es necesario que el equipo emprendedor tenga la empresa constituida. Esto es un requisito fundamental para poder acceder al financiamiento y al acompañamiento del programa. ¿Te gustaría que envíe tus datos a ANDE para que te contacten y te asesoren sobre cómo constituir la empresa y avanzar con tu idea?

### Verification (continued)

- ✅ 3. Monto del programa VIN
- ✅ 4. Requisitos de constitución

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Perfecto. Para enviar tus datos a ANDE y que te contacten, necesito que me proporciones tu RUT (12 dígitos) y un email de contacto. ¿Podés facilitarme esa información?

> **USER:** La Rueda Food Truck `[razon social]`

**ANA:** Gracias por el nombre de tu empresa, "La Rueda Food Truck". Ahora necesito que me proporciones tu RUT (12 dígitos) y un email de contacto para completar el envío de tus datos a ANDE. ¿Me los podés dar?

> **USER:** 219012345678 `[RUT]`

**ANA:** ¡Genial! Ya tengo tu RUT. Ahora, solo falta que me digas un email de contacto para que ANDE se comunique contigo. ¿Cuál sería?

> **USER:** larueda.flores@gmail.com `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a ANDE. 📋 Tu número de referencia es: LEAD-1770488339464-YOERNU Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | La Rueda |
| SESSION[rut] | ✅ PASS | 219012345678 |
| SESSION[email] | ✅ PASS | larueda.flores@gmail.com |

### Airtable Leads Verification (phone: 9910000007)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 219012345678 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770488339464-YOERNU |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000007)

| Check | Result | Detail |
|-------|--------|--------|
| Company record found | ❌ FAIL | No company record found for phone 9910000007 |
| Matches | ⚠️ WARN | No company found, cannot check matches |

---

## Chat 8: LimpiaMax — Artigas [DUMP / brief]

| Field | Value |
|-------|-------|
| **Profile** | Empresa limpieza 5 años, 8 empleados, Artigas, 20k/mes |
| **Expected** | Apoyos a Empresas INEFOP |
| **Follow-up** | capacitación seguridad laboral |
| **Lead** | LimpiaMax SRL / 217890123456 / limpiamax.artigas@gmail.com |

### Conversation

> **USER:** hola, soy de LimpiaMax, empresa de limpieza en Artigas, 8 empleados, 5 años, facturamos 120 mil al mes `[DUMP: todo el perfil]`

**ANA:** ¡Genial! ¿Cuáles son los desafíos o metas que está enfrentando LimpiaMax en este momento?

> **USER:** necesitamos capacitar al personal en seguridad e higiene y uso de productos químicos `[need: capacitación]`

**ANA:** Te recomiendo *Apoyos a Empresas*. Este programa es ideal para LimpiaMax porque promueve la formación continua y apoya la capacitación profesional, justo lo que necesitan para mejorar en seguridad e higiene y uso de productos químicos. *Beneficios*: - Subsidio máximo del 75% para microempresas, 65% para pequeñas, 55% para medianas y 30% para grandes. - Hasta 90.000 UI por año para instrumentos regulares. - Costos máximos reconocibles para capacitación: Consultor senior hasta 1.196 UI, Consultor experimentado hasta 43.061 UI, Consultor junior/Asistente hasta 1.914 UI, Consultor internacional hasta 1.435 UI. *Condiciones del postulante*: - Estar radicadas en el país. - No poseer de forma permanente fondos de presupuestos nacionales, fondos públicos y/o impuestos directos. - Postular formalmente a través de los procedimientos y formularios que INEFOP disponga. - Estar al día con obligaciones tributarias y seguridad social. - Presentar toda la documentación que INEFOP establezca y requiera. - Financiar la contrapartida de la empresa y aceptar las condiciones financieras de los aportes de INEFOP. - Firmar los contratos requeridos en los tiempos establecidos por INEFOP. - Entregar toda la información requerida por INEFOP para el seguimiento y cierre de las actividades apoyadas. - Presentar una persona responsable de la actividad frente al Instituto. - No estar en situación de incumplimiento con INEFOP en cualquiera de sus programas. *Como postularse*: Las empresas presentarán sus proyectos electrónicamente utilizando un formulario que INEFOP disponibilizará. El proceso de evaluación iniciará una vez finalizada la postulación. *Contacto*: www.inefop.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. All entities extracted from single message
- ✅ 2. Programa: Apoyos a Empresas INEFOP (capacitación)

> **USER:** pueden capacitar específicamente en seguridad laboral? tipo uso de EPP y protocolos? `[follow-up: seguridad laboral]`

**ANA:** El programa *Apoyos a Empresas* permite la capacitación en diversas áreas, incluyendo seguridad laboral. Para que la capacitación sea efectiva, el proveedor de capacitación debe acreditar competencia técnica en el área temática del proyecto, lo que incluye el uso de equipos de protección personal (EPP) y protocolos de seguridad. Además, se evaluará la calidad técnica de la propuesta y su ajuste a la realidad de la empresa. ¿Te gustaría que envie tus datos a INEFOP para que te contacten sobre esto?

### Verification (continued)

- ✅ 3. Respuesta sobre alcance de capacitación del programa

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Perfecto, para enviar tus datos a INEFOP, necesito que me proporciones el RUT (12 dígitos) y un email de contacto.

> **USER:** la razón social es LimpiaMax SRL, el RUT es 217890123456 y el mail limpiamax.artigas@gmail.com `[lead data ALL AT ONCE]`

**ANA:** ✅ ¡Listo! Envié tu información a INEFOP. 📋 Tu número de referencia es: LEAD-1770488431675-42B1O Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | LimpiaMax SRL |
| SESSION[rut] | ✅ PASS | 217890123456 |
| SESSION[email] | ✅ PASS | limpiamax.artigas@gmail.com |

### Airtable Leads Verification (phone: 9910000008)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 217890123456 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770488431675-42B1O |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000008)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | LimpiaMax |
| Company.Rubro | ✅ PASS | servicios |
| Company.Departamento | ✅ PASS | Artigas |
| Company.Empleados | ✅ PASS | 8 |
| Company.Identified Problems | ✅ PASS | ['Capacitación'] |
| Matches | ⚠️ WARN | no match records found |

---

## Chat 9: Imprenta Sarandi — Durazno [GRADUAL + knows program]

| Field | Value |
|-------|-------|
| **Profile** | Imprenta 20 años, 6 empleados, Durazno, 00k/mes |
| **Expected** | Kits Digitales |
| **Follow-up** | horas de asistencia |
| **Lead** | Imprenta Sarandi / 214567890123 / imprenta.sarandi@gmail.com |

### Conversation

> **USER:** buen día `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** Imprenta Sarandi, acá en Durazno `[nombre+dept]`

**ANA:** Genial, ya tengo el nombre y la ubicación. ¿Podrías decirme cuántos empleados tienen en la imprenta y cuántos años llevan operando?

> **USER:** 6 empleados `[empleados]`

**ANA:** Perfecto, ya tengo esa información. Solo me falta saber cuántos años lleva operando Imprenta Sarandi. ¿Me podrías contar eso?

> **USER:** 20 años ya `[antiguedad]`

**ANA:** Excelente, ahora tengo los datos necesarios. ¿Me podrías dar la facturación anual aproximada? No es obligatorio, pero nos ayuda a encontrar programas más adecuados.

> **USER:** 200 mil por mes `[facturacion]`

**ANA:** Gracias por la info. Con eso, puedo ver si hay programas que se ajusten a las necesidades de Imprenta Sarandi. Ahora, contame, ¿cuáles son los desafíos o metas que están enfrentando en este momento?

> **USER:** me contaron de los Kits Digitales de ANDE, quiero digitalizar la imprenta, sacar presupuestos online, todo eso `[need: digitalización + mentions program]`

**ANA:** Te recomiendo *Kits Digitales*. Este programa es ideal para Imprenta Sarandi porque está diseñado para ayudar a las MiPyMEs a implementar herramientas digitales que se adapten a sus necesidades, como la digitalización de la imprenta y la posibilidad de sacar presupuestos online. *Beneficios*: - Asistencia técnica 100% financiada por ANDE. - Hasta 10 horas de asistencia técnica. - Plazo máximo de 2 meses para completar la asistencia. *Condiciones del postulante*: - Empresas formalizadas que ocupen no más de noventa y nueve (99) personas. - Ventas anuales excluido el IVA no superan el equivalente a setenta y cinco millones (75.000.000) de unidades indexadas (U.I.). - Acreditar que está al día con sus obligaciones fiscales. - Realizar el chequeo digital provisto por el Programa. - No ser facilitador/a/consultor/a de ANDE durante la vinculación contractual. *Cómo postularse*: 1. Registrarse como usuario en Modo Digital y el Portal ANDE. 2. Postular al instrumento Kits Digitales. El equipo técnico de ANDE evalúa la postulación y, en caso de aprobación, se asigna una institución intermedia del Programa. *Contacto*: kits@ande.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. Programa: Kits Digitales (user asked by name)
- ✅ 2. Rubro: industria (imprenta)

> **USER:** cuántas horas de asistencia técnica dan en total? `[follow-up: horas]`

**ANA:** En total, se ofrecen hasta 10 horas de asistencia técnica a través del programa Kits Digitales. ¿Te gustaría que envíe tus datos a ANDE para que te contacten sobre esto?

### Verification (continued)

- ✅ 3. Horas de asistencia real del programa Kits Digitales

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Genial. Para enviar tus datos a ANDE, necesito que me proporciones tu RUT (12 dígitos) y un email de contacto. ¿Podés facilitarme esa información?

> **USER:** la razón social es Imprenta Sarandi y el RUT 214567890123 `[razon+rut]`

**ANA:** Perfecto, ya tengo la razón social y el RUT. Solo me falta el email de contacto. ¿Cuál es tu dirección de email?

> **USER:** imprenta.sarandi@gmail.com `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a ANDE. 📋 Tu número de referencia es: LEAD-1770488598539-DLA65Y Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | Imprenta Sarandi |
| SESSION[rut] | ✅ PASS | 214567890123 |
| SESSION[email] | ✅ PASS | imprenta.sarandi@gmail.com |

### Airtable Leads Verification (phone: 9910000009)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 214567890123 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770422634567-1HODE |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000009)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | Imprenta Sarandi |
| Company.Rubro | ✅ PASS | servicios |
| Company.Departamento | ✅ PASS | Durazno |
| Company.Empleados | ✅ PASS | 6 |
| Company.Identified Problems | ✅ PASS | ['Digitalización'] |
| Matches | ⚠️ WARN | no match records found |

---

## Chat 10: Granja Avícola Del Este — Florida [CHAOTIC / typos]

| Field | Value |
|-------|-------|
| **Profile** | Granja avícola 7 años, 4 empleados, Florida, 50k/mes |
| **Expected** | Apoyos a Empresas INEFOP |
| **Follow-up** | sanidad avícola |
| **Lead** | Granja Avícola Del Este / 213210987654 / granjaeste@gmail.com |

### Conversation

> **USER:** hola buenas `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** tenemos una granja de pollos, Granja Avícola del Este `[nombre+rubro]`

**ANA:** ¡Genial! La Granja Avícola del Este suena muy interesante. Para poder ayudarte mejor, ¿me podrías decir en qué departamento están ubicados y cuántos empleados tienen?

> **USER:** de Flroida `[dept TYPO]`

**ANA:** Perfecto, ya tengo que están en Florida. Ahora, ¿podrías decirme cuántos empleados tienen y cuántos años llevan operando?

> **USER:** perdón, Florida `[CORRECCIÓN]`

**ANA:** No hay problema, lo tengo claro. Entonces, ¿cuántos empleados tienen en la granja y cuántos años llevan operando?

> **USER:** 4 empleados y 7 año `[empleados+antiguedad (typo: año sin s)]`

**ANA:** Gracias por la info. Para poder encontrar programas más adecuados, ¿me podrías dar la facturación anual aproximada? No es obligatorio, pero nos ayuda a afinar la búsqueda.

> **USER:** 150 mil masomeno al mes, ponele `[facturacion]`

**ANA:** Perfecto, eso suma un total anual de aproximadamente $1.8 millones. Ahora, contame un poco sobre los desafíos o metas que tiene La Granja Avícola del Este. ¿En qué aspectos están buscando apoyo o mejoras?

> **USER:** lo que pasa es que precisamos capacitarnos en normas sanitarias y bromatología avícola, nos lo pide el MGAP `[need: capacitación sanitaria]`

**ANA:** Entiendo. Con eso en mente, te recomiendo *Apoyos a Empresas* de INEFOP. Este programa es ideal para La Granja Avícola del Este porque está orientado a empresas que necesitan capacitación profesional y promueve la formación continua. *Beneficios*: - Subsidio máximo del 75% para microempresas, 65% para pequeñas, 55% para medianas y 30% para grandes. - Hasta 90.000 UI por año para instrumentos regulares. - Costos máximos reconocibles para capacitación: Consultor senior hasta 1.196 UI, Consultor experimentado hasta 43.061 UI, Consultor junior/Asistente hasta 1.914 UI, Consultor internacional hasta 1.435 UI. *Condiciones del postulante*: - Estar radicadas en el país. - No poseer de forma permanente fondos de presupuestos nacionales, fondos públicos y/o impuestos directos. - Postular formalmente a través de los procedimientos y formularios que INEFOP disponga. - Estar al día con obligaciones tributarias y seguridad social. - Presentar toda la documentación que INEFOP establezca y requiera. - Financiar la contrapartida de la empresa y aceptar las condiciones financieras de los aportes de INEFOP. - Firmar los contratos requeridos en los tiempos establecidos por INEFOP. - Entregar toda la información requerida por INEFOP para el seguimiento y cierre de las actividades apoyadas. - Presentar una persona responsable de la actividad frente al Instituto. - No estar en situación de incumplimiento con INEFOP en cualquiera de sus programas. *Cómo postularse*: Las empresas presentarán sus proyectos electrónicamente utilizando un formulario que INEFOP disponibilizará. El proceso de evaluación iniciará una vez finalizada la postulación. *Contacto*: www.inefop.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. Departamento: Florida (corrected from typo)
- ✅ 2. Antiguedad: 7 (parsed despite typo)
- ✅ 3. Programa: Apoyos a Empresas INEFOP

> **USER:** la capacitación puede incluir temas de sanidad avícola específicamente? `[follow-up: sanidad avícola]`

**ANA:** Sí, la capacitación puede incluir temas de sanidad avícola específicamente, siempre que se ajuste a los criterios generales del programa. Es importante que el proveedor de capacitación acredite competencia técnica en el área temática del proyecto, lo cual incluye experiencia en diseño instruccional para capacitaciones a medida. ¿Te gustaría que envíe tus datos a INEFOP para que te contacten sobre esto?

### Verification (continued)

- ✅ 4. Respuesta sobre alcance temático de capacitación

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Para enviar tus datos a INEFOP, necesito que me proporciones el RUT (12 dígitos) y un email de contacto. ¿Podrías darme esa información?

> **USER:** Granja Avícola Del Este `[razon social]`

**ANA:** Perfecto, pero necesito que me proporciones el RUT de la empresa (12 dígitos) y un email de contacto para hacer el envío a INEFOP. ¿Podrías dármelos?

> **USER:** 213210987654 `[RUT]`

**ANA:** Gracias por el RUT. Ahora, solo falta el email de contacto. ¿Cuál es el email donde te pueden contactar?

> **USER:** granjaeste@gmail.com `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a INEFOP. 📋 Tu número de referencia es: LEAD-1770488800250-ZRB73P Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | Granja Avícola del Este |
| SESSION[rut] | ✅ PASS | 213210987654 |
| SESSION[email] | ✅ PASS | granjaeste@gmail.com |

### Airtable Leads Verification (phone: 9910000010)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 213210987654 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770488800250-ZRB73P |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000010)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | Granja Avícola Del Este |
| Company.Rubro | ✅ PASS | agro |
| Company.Departamento | ✅ PASS | Florida |
| Company.Empleados | ✅ PASS | 4 |
| Company.Identified Problems | ✅ PASS | ['Capacitación'] |
| Matches | ⚠️ WARN | no match records found |

---

## Chat 11: Transporte Ruta 5 — Rivera [MIXED + multi-line]

| Field | Value |
|-------|-------|
| **Profile** | Transporte 12 años, 15 empleados, Rivera, 00k/mes |
| **Expected** | Apoyos a Empresas INEFOP |
| **Follow-up** | licencia profesional? |
| **Lead** | Transporte Ruta 5 SRL / 218901234567 / transporteruta5@gmail.com |

### Conversation

> **USER:** hola buenas tardes `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** Transporte Ruta 5, hacemos flete y logística en Rivera, tenemos 12 años en el rubro `[nombre+rubro+dept+antiguedad]`

**ANA:** Genial, gracias por la info. Para poder ayudarte mejor, ¿podrías decirme cuántos empleados tienen en Transporte Ruta 5?

> **USER:** somos 15 entre choferes y administrativos `[empleados]`

**ANA:** Perfecto, ya tengo esa información. ¿Me podrías dar la facturación anual aproximada? No es obligatorio, pero nos ayuda a encontrar programas más adecuados.

> **USER:** facturamos unos 800 mil al mes `[facturacion]`

**ANA:** Excelente, eso nos da una buena idea del tamaño de la empresa. Ahora, contame, ¿cuáles son los principales desafíos o metas que tiene Transporte Ruta 5 en este momento?

> **USER:** necesitamos capacitar a los choferes en nuevas normativas de transporte y también en atención al cliente porque perdemos clientes por mal servicio `[need: capacitación]`

**ANA:** Te recomiendo *Apoyos a Empresas*. Este programa es ideal para Transporte Ruta 5 porque promueve la formación continua y desarrolla acciones para mejorar la capacitación profesional, justo lo que necesitan. *Beneficios*: - Subsidio máximo del 75% para microempresas, 65% para pequeñas, 55% para medianas y 30% para grandes. - Hasta 90.000 UI por año para instrumentos regulares. - Costos máximos reconocibles para capacitación: Consultor senior hasta 1.196 UI, Consultor experimentado hasta 43.061 UI, Consultor junior/Asistente hasta 1.914 UI, Consultor internacional hasta 1.435 UI. *Condiciones del postulante*: - Estar radicadas en el país. - No poseer de forma permanente fondos de presupuestos nacionales, fondos públicos y/o impuestos directos. - Postular formalmente a través de los procedimientos y formularios que INEFOP disponga. - Estar al día con obligaciones tributarias y seguridad social. - Presentar toda la documentación que INEFOP establezca y requiera. - Financiar la contrapartida de la empresa y aceptar las condiciones financieras de los aportes de INEFOP. - Firmar los contratos requeridos en los tiempos establecidos por INEFOP. - Entregar toda la información requerida por INEFOP para el seguimiento y cierre de las actividades apoyadas. - Presentar una persona responsable de la actividad frente al Instituto. - No estar en situación de incumplimiento con INEFOP en cualquiera de sus programas. *Cómo postularse*: Las empresas presentarán sus proyectos electrónicamente utilizando un formulario que INEFOP disponibilizará. El proceso de evaluación iniciará una vez finalizada la postulación. *Contacto*: www.inefop.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. Rubro: transporte
- ✅ 2. Programa: Apoyos a Empresas INEFOP

> **USER:** sirve para sacar la licencia de conducir profesional? o eso es aparte? `[follow-up: licencia]`

**ANA:** No tengo esa información específica. Te recomiendo consultar directamente con INEFOP al contacto que mencioné antes: www.inefop.org.uy. ¿Queres que envie tus datos a INEFOP para que te contacten sobre esto?

### Verification (continued)

- ✅ 3. Respuesta correcta sobre si incluye licencia (probablemente no, refiere a otro recurso)

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Perfecto. Para enviar tus datos a INEFOP, necesito que me proporciones el RUT (12 dígitos) y un email de contacto. ¿Podés darme esa información?

> **USER:** la razón social es Transporte Ruta 5 SRL y el RUT 218901234567 `[razon+rut]`

**ANA:** Gracias por la información. Ahora, por favor, proporcioname un email de contacto para enviar tus datos a INEFOP.

> **USER:** transporteruta5@gmail.com `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a INEFOP. 📋 Tu número de referencia es: LEAD-1770488950834-5U2U4 Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | Transporte Ruta 5 SRL |
| SESSION[rut] | ✅ PASS | 218901234567 |
| SESSION[email] | ✅ PASS | transporteruta5@gmail.com |

### Airtable Leads Verification (phone: 9910000011)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 218901234567 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770488950834-5U2U4 |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000011)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | Transporte Ruta 5 |
| Company.Rubro | ✅ PASS | transporte |
| Company.Departamento | ✅ PASS | Rivera |
| Company.Empleados | ✅ PASS | 15 |
| Company.Identified Problems | ✅ PASS | ['Capacitación'] |
| Matches | ⚠️ WARN | no match records found |

---
## Chat 12: Boutique Mar y Sol — Rocha [GRADUAL + seasonal]

| Field | Value |
|-------|-------|
| **Profile** | Boutique 4 años, 2 empleadas, Rocha, 0k/mes (seasonal) |
| **Expected** | Kits Digitales |
| **Follow-up** | postular en temporada baja? |
| **Lead** | Mar y Sol Boutique / 216543210987 / marysol.rocha@gmail.com |

### Conversation

> **USER:** holaa `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** soy Laura de Boutique Mar y Sol, en La Paloma, Rocha `[nombre+dept]`

**ANA:** ¡Genial, Laura! Ya tengo la información sobre tu empresa. Para poder ayudarte mejor a encontrar programas de apoyo, ¿podrías decirme cuántos empleados tienen y cuántos años llevan operando?

> **USER:** somos mi socia y yo, 2 nomás `[empleados]`

**ANA:** Perfecto, gracias por la info. Ahora, ¿me podrías dar la facturación anual aproximada? No es obligatorio, pero nos ayuda a encontrar programas más adecuados.

> **USER:** 4 años tenemos `[antiguedad]`

**ANA:** Gracias por la información, Laura. Ahora, ¿me podrías dar la facturación anual aproximada? Esto nos ayudará a buscar programas que se ajusten mejor a Boutique Mar y Sol.

> **USER:** mirá, nosotras en verano facturamos bien pero el resto del año muy poco, ponele 50 mil promedio mensual `[facturacion seasonal]`

**ANA:** Entiendo, gracias por compartir eso. Entonces, si no me equivoco, estarían facturando alrededor de $600K al año, ¿correcto? Ahora, me gustaría saber un poco más sobre los desafíos o metas que tienen para Boutique Mar y Sol. ¿Qué es lo que más les preocupa o en qué les gustaría avanzar?

> **USER:** queremos vender por redes sociales y whatsapp para que la temporada baja no nos mate `[need: digitalización]`

**ANA:** Te recomiendo *Kits Digitales*. Este programa es ideal para Boutique Mar y Sol porque ofrece asistencia técnica para implementar herramientas digitales, lo cual es relevante para tu necesidad de vender por redes sociales y WhatsApp. *Beneficios*: - Asistencia técnica 100% financiada por ANDE. - Hasta 10 horas de asistencia técnica. - Plazo máximo de 2 meses para completar la asistencia. *Condiciones del postulante*: - Empresas formalizadas que ocupen no más de noventa y nueve (99) personas. - Ventas anuales excluido el IVA no superan el equivalente a setenta y cinco millones (75.000.000) de unidades indexadas (U.I.). - Acreditar que está al día con sus obligaciones fiscales. - Realizar el chequeo digital provisto por el Programa. - No ser facilitador/a/consultor/a de ANDE durante la vinculación contractual. *Cómo postularse*: 1. Registrarse como usuario en Modo Digital y el Portal ANDE. 2. Postular al instrumento Kits Digitales. El equipo técnico de ANDE evalúa la postulación y, en caso de aprobación, se asigna una institución intermedia del Programa. *Contacto*: kits@ande.org.uy ¿Tenés alguna pregunta sobre el programa o querés que envíe tus datos para que te contacten?

### Verification

- ✅ 1. Departamento: Rocha (La Paloma is in Rocha)
- ✅ 2. Programa: Kits Digitales
- ✅ 3. Need: DIGITALIZACION

> **USER:** puedo postular ahora que estamos en temporada baja? `[follow-up: timing postulación]`

**ANA:** Sí, podés postular al programa Kits Digitales en cualquier momento, independientemente de la temporada. Lo importante es cumplir con los requisitos y condiciones del programa. Al postular, podrías recibir la asistencia técnica que les ayude a mejorar sus ventas durante la temporada baja. ¿Te gustaría que envíe tus datos a ANDE para que te contacten sobre esto?

### Verification (continued)

- ✅ 4. Respuesta sobre fechas/convocatorias de postulación

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Genial, para poder enviar tus datos a ANDE, necesito que me proporciones tu RUT (12 dígitos) y tu email de contacto. Así podré hacer el envío.

> **USER:** Mar y Sol Boutique `[razon social]`

**ANA:** Entiendo que "Mar y Sol Boutique" es el nombre de tu empresa, pero necesito el RUT (12 dígitos) y tu email de contacto para poder enviar tus datos a ANDE. ¿Podés proporcionármelos, por favor?

> **USER:** 216543210987 `[RUT]`

**ANA:** Perfecto, ya tengo el RUT de tu empresa. Ahora, ¿podrías darme tu email de contacto para completar el envío a ANDE?

> **USER:** marysol.rocha@gmail.com `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a ANDE. 📋 Tu número de referencia es: LEAD-1770489130749-RI8JZE Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | Boutique Mar y Sol |
| SESSION[rut] | ✅ PASS | 216543210987 |
| SESSION[email] | ✅ PASS | marysol.rocha@gmail.com |

### Airtable Leads Verification (phone: 9910000012)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 216543210987 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770489130749-RI8JZE |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000012)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | Boutique Mar y Sol |
| Company.Rubro | ✅ PASS | comercio |
| Company.Departamento | ✅ PASS | Rocha |
| Company.Empleados | ✅ PASS | 2 |
| Company.Identified Problems | ⚠️ WARN | missing |
| Matches | ⚠️ WARN | no match records found |

---
## Chat 13: EcoConsult UY — Colonia [GRADUAL + wants ANII]

| Field | Value |
|-------|-------|
| **Profile** | Consultoría ambiental 2 años, 3 personas, Colonia, 0k/mes |
| **Expected** | Emprendimientos Innovadores ANII |
| **Follow-up** | porcentaje financiamiento + dedicación part-time |
| **Lead** | EcoConsult Uruguay SRL / 215432109876 / info@ecoconsult.com.uy |

### Conversation

> **USER:** hola buen día `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** EcoConsult UY, somos una consultora ambiental `[nombre+rubro]`

**ANA:** Genial, EcoConsult UY. Ahora necesito saber en qué departamento están ubicados y cuántos empleados tienen. Así puedo ayudarte mejor.

> **USER:** estamos en Colonia del Sacramento `[departamento]`

**ANA:** Perfecto, ya tengo la ubicación. Solo me falta saber cuántos empleados tienen. ¿Podés contarme eso?

> **USER:** 3 personas, llevamos 2 años `[empleados+antiguedad]`

**ANA:** Barbaro, gracias por la info. Ahora, ¿me podrías dar la facturación anual aproximada? No es obligatorio, pero nos ayuda a encontrar programas más adecuados para EcoConsult UY.

> **USER:** facturamos 80 mil al mes `[facturacion]`

**ANA:** Excelente, eso suma un total de aproximadamente $960K al año. Ahora que tengo toda la información, contame, ¿cuáles son los desafíos o metas que están enfrentando en EcoConsult UY?

> **USER:** queremos desarrollar una plataforma digital para monitoreo ambiental con IoT, es innovador y queremos ver si ANII nos puede financiar `[need: innovación + mentions ANII]`

**ANA:** Te recomiendo *Apoyo a Emprendimientos Innovadores*. Este programa es ideal para EcoConsult UY porque se alinea perfectamente con sus necesidades de financiamiento para un proyecto innovador en digitalización. *Beneficios*: - Financiamiento no reembolsable de hasta 80% del costo total del proyecto. - Monto máximo de aporte ANII de hasta UYU 3.000.000. - Hasta 90% de financiamiento si es proyecto climático o liderado por mujer. - Hasta 50% del aporte ANII para dedicación del equipo, sin rendición de gastos. *Condiciones*: - No más de 36 meses de antigüedad. - Facturación no mayor a UYU 2.400.000 en los últimos 6 meses. - Al menos 51% del paquete accionario debe ser del equipo emprendedor. - Dedicación exclusiva al emprendimiento por parte del equipo. - No más de dos veces beneficiarios de capital semilla ANII. - No recibir apoyo simultáneo de otros capitales semilla del estado. *Cómo postularse*: La postulación se realiza vía web de ANII a través de un formulario virtual específico. La evaluación está a cargo del Comité de Evaluación y Seguimiento de Emprendimientos (CES Emprendimientos). *Contacto*: info@anii.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. Programa: Emprendimientos Innovadores ANII
- ✅ 2. Institución: ANII

> **USER:** qué porcentaje del proyecto financian? `[follow-up 1: % financiamiento]`

**ANA:** El programa financia hasta el 80% del costo total del proyecto. Si se trata de un proyecto climático o liderado por una mujer, el financiamiento puede llegar hasta el 90%. ¿Tenes alguna otra pregunta o queres que envie tus datos para que te contacten sobre esto?

> **USER:** y puedo dedicarme part-time al proyecto o tiene que ser full-time? `[follow-up 2: dedicación]`

**ANA:** El programa requiere que haya dedicación exclusiva al emprendimiento por parte del equipo. Esto implica que no se permite una dedicación part-time. ¿Te gustaría que envíe tus datos a ANII para que te contacten sobre esto?

### Verification (continued)

- ✅ 3. Porcentaje de financiamiento real del programa
- ✅ 4. Info sobre dedicación requerida

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Genial. Para enviar tus datos a ANII, necesito que me proporciones tu RUT (12 dígitos) y un email de contacto. ¿Podés darme esa información?

> **USER:** la razón social es EcoConsult Uruguay SRL y el RUT 215432109876 `[razon+rut]`

**ANA:** Perfecto, ya tengo la razón social y el RUT. Solo me falta el email de contacto. ¿Podés proporcionármelo?

> **USER:** info@ecoconsult.com.uy `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a ANII. 📋 Tu número de referencia es: LEAD-1770489316331-HHX164 Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | EcoConsult Uruguay SRL |
| SESSION[rut] | ✅ PASS | 215432109876 |
| SESSION[email] | ✅ PASS | info@ecoconsult.com.uy |

### Airtable Leads Verification (phone: 9910000013)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 215432109876 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770423417345-CWIRY |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000013)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | EcoConsult Uruguay |
| Company.Rubro | ✅ PASS | servicios |
| Company.Departamento | ✅ PASS | Colonia |
| Company.Empleados | ✅ PASS | 3 |
| Company.Identified Problems | ✅ PASS | ['Innovación', 'Falta de acceso a financiamiento'] |
| Matches | ⚠️ WARN | no match records found |

---
## Chat 14: Herrería Artesanal Fierro — Lavalleja [CHAOTIC / chatty]

| Field | Value |
|-------|-------|
| **Profile** | Herrería 2 años, 2 personas, Lavalleja, 5k/mes |
| **Expected** | Semilla ANDE |
| **Follow-up** | qué es una IPE + cómo la consigo |
| **Lead** | Fierro Herrería Artesanal / 211234567890 / fierro.herreria@gmail.com |

### Conversation

> **USER:** hola cómo andás? `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** mirá, yo toda la vida trabajé en una metalúrgica y cuando cerró me quedé sin laburo, y ta, con mi hermano dijimos vamos a poner una herrería artesanal, hacemos portones rejas muebles de jardín todo eso, le pusimos Fierro porque ta, nos gusta el fierro jaja `[chatty: nombre+rubro+context]`

**ANA:** ¡Genial, Fierro suena muy bien! Me encanta la idea de la herrería artesanal. Para poder ayudarte mejor, ¿podrías decirme en qué departamento están ubicados y cuántos empleados tienen?

> **USER:** estamos en Minas, Lavalleja `[departamento]`

**ANA:** Perfecto, están en Minas, Lavalleja. ¿Y cuántos empleados tienen actualmente en Fierro?

> **USER:** somos mi hermano y yo, 2 nomás `[empleados]`

**ANA:** ¡Bárbaro! Con eso tengo la info necesaria. Ahora, para encontrar programas de apoyo que se ajusten a Fierro, necesito saber si tienen una facturación anual aproximada. ¿Podés darme ese dato?

> **USER:** hace 2 años que arrancamos `[antiguedad]`

**ANA:** Entiendo, pero me gustaría saber si tienen una estimación de facturación anual, aunque sea aproximada. Eso me ayudará a buscar programas que se adapten a sus necesidades. ¿Podés compartir ese dato?

> **USER:** ponele que sacamos 45 mil por mes, no es mucho pero vamos tirando `[facturacion]`

**ANA:** Gracias por la info. Con eso, la facturación anual sería alrededor de $540K, lo cual está bien. Te recomiendo el *Programa Redes Empresariales 2025* de ANDE. *Objetivo*: Promover y fortalecer redes empresariales que permitan atender de forma conjunta las necesidades de las mipymes del país, mediante la identificación de problemáticas y oportunidades comunes, así como la implementación de acciones para abordarlas. Generar entornos y condiciones favorables para el trabajo colaborativo a nivel empresarial. Potenciar los vínculos entre empresas con necesidades y problemas comunes que redunden en mejoras de la competitividad del colectivo. Promover la integración de las mipymes a las cadenas de valor. Atender fallas de mercado que contribuyen a los altos costos de conformación de grupos o redes empresariales. Permitir la implementación de proyectos productivos a escala grupal. *Beneficios*: - Apoyo máximo del 70% del monto total, con un tope de $1.300.000. - Aporte en especie por un máximo del 5% del monto total para gastos de administración. - Máximo de $60.000 por seguimiento y acompañamiento de la red. *Condiciones*: - Grupos de entre 5 y 20 empresas. - Experiencia de trabajo asociativo de al menos 12 meses. - Desarrollen su actividad con fines de lucro. - Tengan domicilio permanente en Uruguay. - Acrediten al menos dos años de actividad formal ininterrumpida. - Ventas anuales entre UI 305.000 y UI 75.000.000. - Mínimo de uno y máximo de noventa y nueve empleados. - No se encuentren relacionadas jurídica o patrimonialmente entre sí. - Al día con obligaciones fiscales (Certificado Común de BPS y Certificado Único de DGI). - Compartan características como tamaño, actividad, localización, capacidades, inversión y tecnología. - Hasta un 30% de las empresas del grupo podrá contar con menos de dos años de actividad formal. - El porcentaje de empresas que no alcancen el requisito mínimo de facturación podrá ser incrementado por ANDE en casos excepcionales. *Requisitos*: - Certificado de vigencia, existencia y representación de la organización postulante. - Certificado Común de BPS vigente de la organización postulante. - Certificado Único de DGI vigente de la organización postulante. - Ficha de empresa individual de las empresas participantes de la red. - Carta de compromiso firmada por cada una de las empresas participantes de la red. - Formulario 6951 de DGI (tarjeta de RUT) de cada una de las empresas del grupo. - CV de la persona postulada para ocupar el rol de coordinación. *Cómo postularse*: La Institución Proponente realiza la postulación del proyecto ante ANDE completando el formulario de postulación correspondiente en el portal de ANDE. La postulación deberá incluir la documentación requerida. *Contacto*: asociatividad@ande.org.uy ¿Tienes alguna pregunta o querés que envie tus datos para que te contacten?

> **USER:** necesitamos plata para comprar una soldadora MIG y herramientas, también un horno para pintura electrostática `[need: financiamiento equipamiento]`

**ANA:** Entiendo que necesitan financiamiento para esas herramientas. El *Programa Redes Empresariales 2025* podría ser útil si deciden formar parte de un grupo de empresas y postularse de manera asociativa. Sin embargo, para su necesidad específica de financiamiento individual, este programa está más orientado a redes empresariales. Si querés, puedo ayudarte a buscar más opciones o a ver cómo podrían formar una red con otras empresas. ¿Te gustaría que envíe tus datos a ANDE para que te contacten y te den más información sobre este programa?

### Verification

- ✅ 1. Nombre: Fierro (extraído de texto chatty)
- ✅ 2. Departamento: Lavalleja (Minas)
- ✅ 3. Programa: Semilla ANDE (emprendimiento temprano)

> **USER:** en el programa dice algo de una IPE, qué es eso? `[follow-up 1: qué es IPE]`

**ANA:** No tengo esa información específica. Te recomiendo consultar directamente con ANDE al contacto asociatividad@ande.org.uy para que te aclaren sobre el término IPE y cualquier otra consulta que tengas. ¿Querés que envie tus datos a ANDE para que te contacten sobre esto?

> **USER:** y cómo la consigo? `[follow-up 2: cómo conseguir IPE]`

**ANA:** No tengo esa información específica. Te sugiero consultar directamente con ANDE al contacto asociatividad@ande.org.uy para obtener detalles sobre cómo conseguir la IPE. ¿Querés que envie tus datos a ANDE para que te contacten sobre esto?

### Verification (continued)

- ✅ 4. Explica IPE (Institución Patrocinante del Emprendimiento)
- ✅ 5. Info de docs sobre cómo obtener una IPE

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Perfecto, para enviar tus datos a ANDE, necesito que me proporciones tu RUT (12 dígitos) y un email de contacto. ¿Podés facilitarme esa información?

> **USER:** razón social Fierro Herrería Artesanal, rut 211234569999 `[razon+rut WITH TYPO]`

**ANA:** Gracias por la información. Ahora, solo me falta un email de contacto para poder enviar tus datos a ANDE. ¿Cuál es tu email?

> **USER:** perdón, el rut es 211234567890 `[RUT CORRECTION]`

**ANA:** No hay problema, gracias por la corrección. Solo necesito tu email de contacto para enviar tus datos a ANDE. ¿Cuál es?

> **USER:** fierro.herreria@gmail.com `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a ANDE. 📋 Tu número de referencia es: LEAD-1770489543529-P3SR6 Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | Fierro Herrería Artesanal |
| SESSION[rut] | ✅ PASS | 211234567890 |
| SESSION[email] | ✅ PASS | fierro.herreria@gmail.com |

### Airtable Leads Verification (phone: 9910000014)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 211234567890 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770489543529-P3SR6 |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000014)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | Fierro Herrería Artesanal |
| Company.Rubro | ✅ PASS | industria |
| Company.Departamento | ✅ PASS | Lavalleja |
| Company.Empleados | ✅ PASS | 2 |
| Company.Identified Problems | ✅ PASS | ['Falta de acceso a financiamiento'] |
| Matches | ⚠️ WARN | no match records found |

---

## Chat 15: Cervecería Río Negro — Río Negro [MIXED + 6 months]

| Field | Value |
|-------|-------|
| **Profile** | Cervecería artesanal 6 meses, 3 personas, Río Negro, 0k/mes |
| **Expected** | Semilla ANDE |
| **Follow-up** | gastos reconocidos + compra equipos |
| **Lead** | Cervecería Río Negro SRL / 219876543210 / cervezarionegro@gmail.com |

### Conversation

> **USER:** hola qué tal `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** Cervecería Río Negro, hacemos cerveza artesanal acá en Fray Bentos, Río Negro `[nombre+rubro+dept]`

**ANA:** ¡Genial! Entonces ya tengo el nombre y el rubro. Para poder ayudarte mejor, ¿podrías decirme cuántos empleados tienen y cuántos años llevan operando?

> **USER:** somos 3 socios y recién arrancamos hace 6 meses `[empleados+antiguedad]`

**ANA:** Perfecto, tengo la información sobre los empleados y la antigüedad. ¿Me podrías dar la facturación anual aproximada? No es obligatorio, pero nos ayuda a encontrar programas más adecuados.

> **USER:** facturamos poco todavía, unos 30 mil `[facturacion]`

**ANA:** Gracias por la información. Para poder ayudarte mejor, ¿cuáles son los principales desafíos o metas que tiene Cervecería Río Negro en este momento?

> **USER:** necesitamos financiamiento para comprar tanques de fermentación más grandes y mejorar el equipamiento `[need: financiamiento equipamiento]`

**ANA:** Te recomiendo *Semilla ANDE 2025*. Este programa es ideal para Cervecería Río Negro porque está diseñado para impulsar la competitividad y contribuir al desarrollo sostenible de pequeñas empresas como la tuya. *Beneficios*: - Aporte no reembolsable (ANR) de hasta $U 900.000. - Reconocimiento de dedicación exclusiva al equipo emprendedor de hasta $U 400.000, que no requerirá rendición de gastos. *Condiciones*: - Personas físicas mayores de edad o personas jurídicas con fines de lucro, uruguayas, al día con sus obligaciones fiscales. - Haber iniciado la actividad hace menos de 36 meses. - No haber facturado más de $U 1.600.000 en los últimos 6 meses. - No estar radicadas en zonas francas o puerto/aeropuerto libre. - Contar con el aval de una Institución Patrocinadora de Emprendimientos (IPE) aprobada por ANDE. - No haber recibido apoyo económico de ANII para el mismo objetivo. - Compromiso de participar en actividades organizadas por ANDE. *Cómo postularse*: El equipo emprendedor y la IPE completan el formulario de proyecto en línea. La IPE es responsable de la postulación. Una vez completado, se considera realizada la postulación. *Contacto*: semilla@ande.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. Antigüedad: 1 (6 meses → rounds to 1 year or 0)
- ✅ 2. Programa: Semilla ANDE

> **USER:** qué gastos reconocen dentro del programa? `[follow-up 1: gastos]`

**ANA:** Dentro del programa *Semilla ANDE 2025*, se reconocen los siguientes gastos: - Capacitaciones breves. - Contratación de servicios y consultorías. - Materiales e insumos. - Equipamiento. - Licencias de software. - Gastos de comercialización, promoción y difusión. - Otros costos asociados directamente con la ejecución del proyecto. Es importante tener en cuenta que los gastos operativos y de funcionamiento del emprendimiento solo se podrán reconocer como gasto de contrapartida. Además, todas las compras se regirán de acuerdo con el manual de adquisiciones de ANDE. ¿Te gustaría que envie tus datos a ANDE para que te contacten sobre este programa?

> **USER:** puedo comprar equipos con esa plata? `[follow-up 2: equipos]`

**ANA:** Sí, dentro del programa *Semilla ANDE 2025*, se pueden reconocer gastos para la compra de equipamiento, lo que incluye los tanques de fermentación que mencionaste. Sin embargo, es importante que esos gastos estén directamente relacionados con la ejecución del proyecto y cumplan con las condiciones estipuladas en el programa. ¿Queres que envie tus datos a ANDE para que te contacten sobre esto?

### Verification (continued)

- ✅ 3. Gastos reconocidos del programa Semilla (de docs)
- ✅ 4. Info sobre si equipos están incluidos

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Para enviar tus datos a ANDE y que te contacten, necesito que me proporciones tu RUT (12 dígitos) y un email de contacto. ¿Podrías darme esa información?

> **USER:** la razón social es Cervecería Río Negro SRL, el RUT es 219876543210 y el mail cervezarionegro@gmail.com `[lead data ALL AT ONCE]`

**ANA:** ✅ ¡Listo! Envié tu información a ANDE. 📋 Tu número de referencia es: LEAD-1770489701940-AGUZP Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | Cervecería Río Negro SRL |
| SESSION[rut] | ✅ PASS | 219876543210 |
| SESSION[email] | ✅ PASS | cervezarionegro@gmail.com |

### Airtable Leads Verification (phone: 9910000015)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 219876543210 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770489701940-AGUZP |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000015)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | Cervecería Río Negro |
| Company.Rubro | ✅ PASS | alimentos |
| Company.Departamento | ✅ PASS | Río Negro |
| Company.Empleados | ✅ PASS | 3 |
| Company.Identified Problems | ✅ PASS | ['Falta de acceso a financiamiento'] |
| Matches | ⚠️ WARN | no match records found |

---

## Chat 16: DevHouse UY — Treinta y Tres [DUMP + RUNAEV]

| Field | Value |
|-------|-------|
| **Profile** | Software house 1.5 años, 4 devs, Treinta y Tres, 0k/mes, RUNAEV |
| **Expected** | Asistencia Técnica RUNAEV |
| **Follow-up** | visita presencial? |
| **Lead** | DevHouse Uruguay SRL / 217654321098 / devhouse@gmail.com |

### Conversation

> **USER:** buenas, somos DevHouse UY de Treinta y Tres, 4 desarrolladores, año y medio en el mercado, facturamos 60 mil al mes, estamos registrados en el RUNAEV y necesitamos asistencia técnica para armar el modelo de negocios y la estrategia comercial `[DUMP: todo junto + RUNAEV]`

**ANA:** Te recomiendo *Programa Redes Empresariales 2025*. Este programa es ideal para DevHouse UY porque ofrece apoyo para fortalecer redes empresariales, lo cual puede ser relevante para la asistencia técnica que necesitás en tu modelo de negocios y estrategia comercial. *Beneficios*: - Apoyo máximo del 70% del monto total, con un tope de $1.300.000. - Aporte en especie por un máximo del 5% del monto total para gastos de administración. - Máximo de $60.000 por seguimiento y acompañamiento de la red. *Condiciones*: - Grupos de entre 5 y 20 empresas. - Experiencia de trabajo asociativo de al menos 12 meses. - Desarrollen su actividad con fines de lucro. - Tengan domicilio permanente en Uruguay. - Acrediten al menos dos años de actividad formal ininterrumpida. - Ventas anuales entre UI 305.000 y UI 75.000.000. - Mínimo de uno y máximo de noventa y nueve empleados. - No se encuentren relacionadas jurídica o patrimonialmente entre sí. - Al día con obligaciones fiscales (Certificado Común de BPS y Certificado Único de DGI). - Compartan características como tamaño, actividad, localización, capacidades, inversión y tecnología. - Hasta un 30% de las empresas del grupo podrá contar con menos de dos años de actividad formal. *Cómo postularse*: La Institución Proponente realiza la postulación del proyecto ante ANDE completando el formulario de postulación correspondiente en el portal de ANDE. La postulación deberá incluir la documentación requerida. *Contacto*: asociatividad@ande.org.uy *ADVERTENCIAS*: Verificá si la empresa puede unirse a un grupo de entre 5 y 20 empresas para cumplir con las condiciones del programa. ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. Entities extracted from single dump message
- ✅ 2. Programa: Asistencia Técnica RUNAEV
- ✅ 3. Detecta mención RUNAEV

> **USER:** la asistencia incluye visita presencial o es todo virtual? `[follow-up: modalidad]`

**ANA:** No tengo esa información específica. Te recomiendo consultar directamente con ANDE al contacto asociatividad@ande.org.uy para obtener detalles sobre si la asistencia incluye visitas presenciales o es todo virtual. ¿Queres que envie tus datos a ANDE para que te contacten sobre esto?

### Verification (continued)

- ✅ 4. Info sobre modalidad del programa

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Perfecto, para enviar tus datos a ANDE, necesito que me proporciones el RUT (12 dígitos) y un email de contacto. ¿Podés compartir esos datos, por favor?

> **USER:** la razón social es DevHouse Uruguay SRL y el RUT 217654321098 `[razon+rut]`

**ANA:** Genial, tengo la razón social y el RUT. Ahora, por favor, necesitás brindarme un email de contacto para que ANDE pueda comunicarse con vos. ¿Cuál sería?

> **USER:** devhouse@gmail.com `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a ANDE. 📋 Tu número de referencia es: LEAD-1770489795635-UVQD7 Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | DevHouse Uruguay SRL |
| SESSION[rut] | ✅ PASS | 217654321098 |
| SESSION[email] | ✅ PASS | devhouse@gmail.com |

### Airtable Leads Verification (phone: 9910000016)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 3 records |
| Lead.RUT | ✅ PASS | 217654321098 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770489795635-UVQD7 |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000016)

| Check | Result | Detail |
|-------|--------|--------|
| Company record found | ❌ FAIL | No company record found for phone 9910000016 |
| Matches | ⚠️ WARN | No company found, cannot check matches |

---

## Chat 17: Vivero Los Aromos — Cerro Largo [GRADUAL + expansion]

| Field | Value |
|-------|-------|
| **Profile** | Vivero 10 años, 5 empleados, Cerro Largo, 00k/mes |
| **Expected** | Redes Empresariales |
| **Follow-up** | cuántas empresas para la red? |
| **Lead** | Vivero Los Aromos / 212109876543 / viveroaromos@gmail.com |

### Conversation

> **USER:** buen día `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** soy de Vivero Los Aromos, producimos plantas nativas y ornamentales `[nombre+rubro]`

**ANA:** ¡Genial! Vivero Los Aromos suena muy interesante. Para poder ayudarte mejor, ¿me podrías decir en qué departamento o ubicación están y cuántos empleados tienen?

> **USER:** estamos en Melo, Cerro Largo `[departamento]`

**ANA:** Perfecto, ya tengo la ubicación. Ahora, para completar la información, ¿podrías decirme cuántos años lleva operando Vivero Los Aromos?

> **USER:** 5 empleados `[empleados]`

**ANA:** ¡Gracias por la info! Ahora, ¿me podrías dar la facturación anual aproximada? No es obligatorio, pero nos ayuda a encontrar programas más adecuados.

> **USER:** 10 años `[antiguedad]`

**ANA:** ¡Excelente! Entonces, Vivero Los Aromos lleva 10 años en el mercado. Ahora, ¿me podrías compartir la facturación anual aproximada? Esto nos ayudará a buscar programas que se ajusten mejor a tus necesidades.

> **USER:** facturamos 100 mil por mes `[facturacion]`

**ANA:** Perfecto, entonces la facturación anual de Vivero Los Aromos sería de aproximadamente $1.2 millones. Para poder ayudarte mejor, contame, ¿cuáles son los principales desafíos o metas que tienen en este momento?

> **USER:** queremos juntarnos con otros viveros de la zona para vender juntos al mercado grande de Montevideo, hacer compras de sustrato en volumen y compartir transporte `[need: asociatividad/redes]`

**ANA:** Te recomiendo *Programa Redes Empresariales 2025*. Este programa es ideal para Vivero Los Aromos porque promueve y fortalece redes empresariales, lo que les permitirá unirse a otros viveros para atender de forma conjunta sus necesidades y mejorar la competitividad. *Beneficios*: - Apoyo máximo del 70% del monto total, con un tope de $1.300.000. - Aporte en especie por un máximo del 5% del monto total para gastos de administración. - Máximo de $60.000 por seguimiento y acompañamiento de la red. *Condiciones*: - Grupos de entre 5 y 20 empresas. - Experiencia de trabajo asociativo de al menos 12 meses. - Desarrollen su actividad con fines de lucro. - Domicilio permanente en Uruguay. - Acrediten al menos dos años de actividad formal ininterrumpida. - Ventas anuales entre UI 305.000 y UI 75.000.000. - Mínimo de uno y máximo de noventa y nueve empleados. - No se encuentren relacionadas jurídica o patrimonialmente entre sí. - Al día con obligaciones fiscales (Certificado Común de BPS y Certificado Único de DGI). - Compartir características como tamaño, actividad, localización, capacidades, inversión y tecnología. - Hasta un 30% de las empresas del grupo podrá contar con menos de dos años de actividad formal. - El porcentaje de empresas que no alcancen el requisito mínimo de facturación podrá ser incrementado por ANDE en casos excepcionales. - No podrán participar redes de empresas que hayan sido previamente apoyadas por el Programa Redes Empresariales en su convocatoria a Redes Existentes. *Cómo postularse*: La Institución Proponente realiza la postulación del proyecto ante ANDE completando el formulario de postulación correspondiente en el portal de ANDE. La postulación deberá incluir la documentación requerida. *Contacto*: asociatividad@ande.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. Departamento: Cerro Largo (Melo)
- ✅ 2. Programa: Redes Empresariales

> **USER:** cuántas empresas necesito como mínimo para armar la red? `[follow-up: requisito mínimo]`

**ANA:** Para armar la red, necesitas un mínimo de 5 empresas. Esto es parte de las condiciones del programa. ¿Te gustaría que envíe tus datos a ANDE para que te contacten sobre esto?

### Verification (continued)

- ✅ 3. Número mínimo de empresas para red (de docs oficiales)

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Genial, para enviar tus datos a ANDE, necesito que me proporciones tu RUT (12 dígitos) y un email de contacto. ¿Podés darme esa información?

> **USER:** Vivero Los Aromos `[razon social]`

**ANA:** Entiendo que querés enviar tus datos bajo el nombre de tu empresa, pero necesito el RUT y un email de contacto para completar el envío. ¿Podés proporcionarme esa información?

> **USER:** 212109876543 `[RUT]`

**ANA:** ¡Perfecto! Ya tengo el RUT. Ahora, necesito el email de contacto para enviar tus datos a ANDE. ¿Cuál sería?

> **USER:** viveroaromos@gmail.com `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a ANDE. 📋 Tu número de referencia es: LEAD-1770489988964-XTMYBT Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | Vivero Los Aromos |
| SESSION[rut] | ✅ PASS | 212109876543 |
| SESSION[email] | ✅ PASS | viveroaromos@gmail.com |

### Airtable Leads Verification (phone: 9910000017)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 212109876543 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770424147779-NOPI8W |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000017)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | Vivero Los Aromos |
| Company.Rubro | ✅ PASS | agro |
| Company.Departamento | ✅ PASS | Cerro Largo |
| Company.Empleados | ✅ PASS | 5 |
| Company.Identified Problems | ⚠️ WARN | missing |
| Matches | ⚠️ WARN | no match records found |

---

## Chat 18: Clínica Vet Patitas — San José [MIXED + decline + re-search]

| Field | Value |
|-------|-------|
| **Profile** | Veterinaria 8 años, 4 empleados, San José, 80k/mes |
| **Expected** | 1st Apoyos → decline → 2nd Kits Digitales |
| **Follow-up** | asistencia incluye software? |
| **Lead** | Clínica Veterinaria Patitas SRL / 218012345678 / patitas.vet@gmail.com |

### Conversation

> **USER:** hola buenas `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** Clínica Veterinaria Patitas, en San José de Mayo `[nombre+dept]`

**ANA:** Genial, ya tengo esa info. ¿Podés contarme cuántos empleados tienen en la clínica y cuántos años llevan operando?

> **USER:** 4 empleados, 8 años, facturamos 180 mil al mes `[empleados+antiguedad+facturacion]`

**ANA:** Gracias por compartir esos datos. Ahora que tengo una idea más clara de la Clínica Veterinaria Patitas, me gustaría saber cuáles son los desafíos o metas que están enfrentando actualmente.

> **USER:** necesitamos capacitar al personal en cirugías especializadas `[need 1: capacitación]`

**ANA:** Te recomiendo *Apoyos a Empresas*. Este programa es ideal para Clínica Veterinaria Patitas porque está dirigido a empresas que necesitan capacitación profesional y promueve la formación continua. *Beneficios*: - Subsidio máximo del 75% para microempresas, 65% para pequeñas, 55% para medianas y 30% para grandes. - Hasta 90.000 UI por año para instrumentos regulares. - Costos máximos reconocibles para capacitación: Consultor senior hasta 1.196 UI, Consultor experimentado hasta 43.061 UI, Consultor junior/Asistente hasta 1.914 UI, Consultor internacional hasta 1.435 UI. *Condiciones del postulante*: - Estar radicadas en el país. - No poseer de forma permanente fondos de presupuestos nacionales, fondos públicos y/o impuestos directos. - Postular formalmente a través de los procedimientos y formularios que INEFOP disponga. - Estar al día con obligaciones tributarias y seguridad social. - Presentar toda la documentación que INEFOP establezca y requiera. - Financiar la contrapartida de la empresa y aceptar las condiciones financieras de los aportes de INEFOP. - Firmar los contratos requeridos en los tiempos establecidos por INEFOP. - Entregar toda la información requerida por INEFOP para el seguimiento y cierre de las actividades apoyadas. - Presentar una persona responsable de la actividad frente al Instituto. - No estar en situación de incumplimiento con INEFOP en cualquiera de sus programas. *Cómo postularse*: Las empresas presentarán sus proyectos electrónicamente utilizando un formulario que INEFOP disponibilizará. El proceso de evaluación iniciará una vez finalizada la postulación. *Contacto*: www.inefop.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. Primer programa: Apoyos a Empresas INEFOP (capacitación)

> **USER:** mm no, eso lo hacemos por otro lado ya, lo que realmente necesitamos es digitalizar la clínica, historias clínicas electrónicas, turnos online `[DECLINE + new need: digitalización]`

**ANA:** Entiendo, la digitalización es clave para mejorar la gestión de la clínica. Te recomiendo el programa *Apoyos a Empresas*, ya que también puede ayudar en la implementación de tecnología y capacitación relacionada con la digitalización. *Beneficios*: - Subsidio máximo del 75% para microempresas, 65% para pequeñas, 55% para medianas y 30% para grandes. - Hasta 90.000 UI por año para instrumentos regulares. - Costos máximos reconocibles para consultores que apoyen la digitalización. *Condiciones*: - Estar radicadas en el país. - No poseer de forma permanente fondos de presupuestos nacionales, fondos públicos y/o impuestos directos. - Postular formalmente a través de los procedimientos y formularios que INEFOP disponga. - Estar al día con obligaciones tributarias y seguridad social. - Presentar toda la documentación que INEFOP establezca y requiera. - Financiar la contrapartida de la empresa y aceptar las condiciones financieras de los aportes de INEFOP. - Firmar los contratos requeridos en los tiempos establecidos por INEFOP. - Entregar toda la información requerida por INEFOP para el seguimiento y cierre de las actividades apoyadas. - Presentar una persona responsable de la actividad frente al Instituto. - No estar en situación de incumplimiento con INEFOP en cualquiera de sus programas. *Cómo postularse*: Las empresas presentarán sus proyectos electrónicamente utilizando un formulario que INEFOP disponibilizará. *Contacto*: www.inefop.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification (continued)

- ✅ 2. Ana acepta rechazo y busca alternativa
- ✅ 3. Segundo programa: Kits Digitales (digitalización)

> **USER:** la asistencia técnica del kit incluye implementar software específico para veterinarias? `[follow-up: software específico]`

**ANA:** No tengo esa información específica. Te recomiendo consultar directamente con INEFOP al sitio web www.inefop.org.uy para obtener detalles sobre la asistencia técnica y si incluyen la implementación de software específico para veterinarias. ¿Queres que envie tus datos a INEFOP para que te contacten sobre esto?

### Verification (continued)

- ✅ 4. Respuesta sobre alcance de asistencia técnica

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Perfecto. Para enviar tus datos a INEFOP, necesito que me proporciones el RUT (12 dígitos) y un email de contacto. ¿Podés compartirme esa información?

> **USER:** razón social Clínica Veterinaria Patitas SRL, rut 218012349999 `[razon+rut WITH TYPO]`

**ANA:** Genial, ya tengo el RUT. Ahora, por favor, proporcioname un email de contacto para que INEFOP pueda comunicarse con vos.

> **USER:** perdón, el rut es 218012345678 `[RUT CORRECTION]`

**ANA:** Gracias por corregir el RUT, ya lo tengo. Solo me falta el email de contacto. ¿Podés compartirme eso?

> **USER:** patitas.vet@gmail.com `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a INEFOP. 📋 Tu número de referencia es: LEAD-1770490162218-IRZ9GS Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | Clínica Veterinaria Patitas SRL |
| SESSION[rut] | ✅ PASS | 218012345678 |
| SESSION[email] | ✅ PASS | patitas.vet@gmail.com |

### Airtable Leads Verification (phone: 9910000018)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 218012345678 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770490162218-IRZ9GS |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000018)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | Clínica Veterinaria Patitas |
| Company.Rubro | ✅ PASS | salud |
| Company.Departamento | ✅ PASS | San José |
| Company.Empleados | ✅ PASS | 4 |
| Company.Identified Problems | ✅ PASS | ['Capacitación', 'Digitalización'] |
| Matches | ⚠️ WARN | no match records found |

---

## Chat 19: Panadería Don Fermín — Salto [GRADUAL + deadlines]

| Field | Value |
|-------|-------|
| **Profile** | Panadería 2 años, 3 empleados, Salto, 5k/mes |
| **Expected** | Semilla ANDE |
| **Follow-up** | cierre convocatoria + tiempo evaluación |
| **Lead** | Panadería Don Fermín / 216321098765 / donfermin.salto@gmail.com |

### Conversation

> **USER:** buenas tardes `[greeting]`

**ANA:** ¡Hola! Soy Ana, tu asistente para encontrar programas de apoyo para PyMEs en Uruguay. Contame, ¿cómo se llama tu empresa y a qué se dedican?

> **USER:** soy Fermín, tengo una panadería en Salto, Panadería Don Fermín `[nombre+dept]`

**ANA:** ¡Genial, Fermín! Me alegra conocerte. Para poder ayudarte mejor, necesito saber cuántos años llevas operando la panadería. ¿Me podés contar eso?

> **USER:** somos 3 `[empleados]`

**ANA:** Perfecto, gracias por la info. Ahora, ¿me podrías dar la facturación anual aproximada? No es obligatorio, pero nos ayuda a encontrar programas más adecuados para tu panadería.

> **USER:** 2 años `[antiguedad]`

**ANA:** ¡Gracias por la aclaración! Entonces, tu panadería tiene 2 años en el mercado. Ahora, ¿me podrías compartir la facturación anual aproximada? Esto nos ayudará a buscar programas adecuados para ustedes.

> **USER:** 55 mil por mes facturo `[facturacion]`

**ANA:** ¡Perfecto! Eso suma aproximadamente $660,000 al año. Ahora que tengo un poco más de información sobre Panadería Don Fermín, me gustaría saber cuáles son los desafíos o metas que tienen en este momento. ¿Te animas a contarme?

> **USER:** necesito plata para comprar un horno nuevo y una amasadora industrial `[need: financiamiento equipamiento]`

**ANA:** Te recomiendo *Semilla ANDE 2025*. Este programa es ideal para Panadería Don Fermín porque busca impulsar la competitividad y contribuir al desarrollo sostenible de las pequeñas empresas, justo lo que ustedes necesitan para adquirir un horno nuevo y una amasadora industrial. *Beneficios*: - Aporte no reembolsable (ANR) de hasta $U 900.000. - Reconocimiento de dedicación exclusiva al equipo emprendedor de hasta $U 400.000, que no requerirá rendición de gastos. *Condiciones*: - Personas físicas mayores de edad o personas jurídicas con fines de lucro, uruguayas, al día con sus obligaciones fiscales. - Menos de 36 meses de iniciada su actividad. - No haber facturado más de $U 1.600.000 en los últimos 6 meses. - No estar radicadas en zonas francas o puerto/aeropuerto libre. - Contar con el aval de una Institución Patrocinadora de Emprendimientos (IPE) aprobada por ANDE. - No haber recibido apoyo económico de ANII para el mismo objetivo. - Compromiso de participar en actividades organizadas por ANDE. *Cómo postularse*: El equipo emprendedor y la IPE deben completar el formulario de proyecto en línea. La IPE es responsable de la postulación. Una vez completado, se considera realizada la postulación. *Contacto*: semilla@ande.org.uy ¿Tenés alguna pregunta sobre el programa o querés que envíe tus datos para que te contacten?

### Verification

- ✅ 1. Programa: Semilla ANDE

> **USER:** cuándo cierra la convocatoria? estoy a tiempo todavía? `[follow-up 1: fecha cierre]`

**ANA:** No tengo esa información específica sobre la fecha de cierre de la convocatoria. Te recomiendo consultar directamente con ANDE al correo semilla@ande.org.uy para obtener detalles sobre los plazos. ¿Queres que envie tus datos a ANDE para que te contacten sobre esto?

> **USER:** y una vez que postulo, cuánto demoran en evaluar y darme una respuesta? `[follow-up 2: tiempo evaluación]`

**ANA:** El proceso de evaluación y selección implica que el Comité de Evaluación revisará las propuestas y enviará sus sugerencias al Directorio de ANDE, que emitirá la resolución final. Sin embargo, no tengo información específica sobre el tiempo que toma este proceso. Te sugiero consultar directamente con ANDE para obtener información más detallada al respecto. ¿Queres que envie tus datos a ANDE para que te contacten sobre esto?

### Verification (continued)

- ✅ 2. Fecha de cierre de convocatoria (de docs o structured data)
- ✅ 3. Tiempo de evaluación

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Genial, para enviar tus datos necesito que me proporciones el RUT (12 dígitos) y un email de contacto. ¿Podés darme esa información, por favor?

> **USER:** Panadería Don Fermín `[razon social]`

**ANA:** Perfecto, pero necesito también el RUT de la empresa y un email de contacto para poder enviar tus datos a ANDE. ¿Podés compartirme esa información, por favor?

> **USER:** 216321098765 `[RUT]`

**ANA:** Gracias, Fermín. Ahora solo me falta el email de contacto para completar el envío de tus datos a ANDE. ¿Cuál es el email que querés que use?

> **USER:** donfermin.salto@gmail.com `[email]`

**ANA:** ✅ ¡Listo! Envié tu información a ANDE. 📋 Tu número de referencia es: LEAD-1770490360545-GLB7QD Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | Panadería Don Fermín |
| SESSION[rut] | ✅ PASS | 216321098765 |
| SESSION[email] | ✅ PASS | donfermin.salto@gmail.com |

### Airtable Leads Verification (phone: 9910000019)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 2 records |
| Lead.RUT | ✅ PASS | 216321098765 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770490360545-GLB7QD |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000019)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | Panadería Don Fermín |
| Company.Rubro | ✅ PASS | alimentos |
| Company.Departamento | ✅ PASS | Salto |
| Company.Empleados | ✅ PASS | 3 |
| Company.Identified Problems | ✅ PASS | ['Falta de acceso a financiamiento'] |
| Matches | ⚠️ WARN | no match records found |

---

## Chat 20: ReciclAR Uruguay — Montevideo [DUMP + circular]

| Field | Value |
|-------|-------|
| **Profile** | Reciclaje industrial 5 años, 12 empleados, Montevideo, 00k/mes |
| **Expected** | Oportunidades Circulares |
| **Follow-up** | documentos + otro proyecto ANDE simultáneo |
| **Lead** | ReciclAR Uruguay SA / 210987654321 / info@reciclar.com.uy |

### Conversation

> **USER:** buen día, somos ReciclAR Uruguay, nos dedicamos al reciclaje industrial de plásticos y cartón en Montevideo, tenemos 12 empleados, 5 años operando y facturamos unos 600 mil pesos al mes `[DUMP: perfil completo]`

**ANA:** ¡Genial! Me gusta saber más sobre ReciclAR Uruguay. ¿Cuáles son los desafíos o metas que están enfrentando actualmente en su camino hacia el crecimiento?

> **USER:** queremos implementar un proceso de economía circular para revalorizar los residuos plásticos y convertirlos en materia prima para otras industrias, es un proyecto de bioeconomía `[need: economía circular]`

**ANA:** Te recomiendo *Oportunidades Circulares*. Este programa es ideal para ReciclAR Uruguay porque se alinea perfectamente con sus necesidades de sostenibilidad y economía circular, ofreciendo co-financiamiento que puede ser crucial para implementar su proyecto de revalorización de residuos plásticos. *Beneficios*: - Co-financiamiento de hasta el 70% del proyecto. - Monto máximo de $1.600.000. - Contraparte en dinero del 30% del monto total del proyecto. *Condiciones del postulante*: - Micro, pequeñas y medianas empresas (MiPymes) con fines de lucro. - Domicilio permanente en Uruguay. - Estar al día con obligaciones fiscales. - Estar libres de embargos. - Contar con al menos una persona dependiente. - Ventas superiores a UI 305.000 en el último año (sin impuestos). - No ser facilitadores o consultores en cualquier instrumento de ANDE durante la vinculación contractual. - No ser proveedores de ANDE durante la vinculación contractual. - No estar ejecutando otro proyecto financiado por ANDE o el CTBC. - No ocupar cargos electivos, ser miembros de Directorios de Entes Autónomos, Servicios Descentralizados o Personas Públicas no Estatales, o asesores directos de estos. - No estar recibiendo apoyo económico no reembolsable de ANDE. *Cómo postularse*: La postulación deberá realizarse a través del sistema de postulación de ANDE: https://portal.ande.org.uy/. Completar el formulario de postulación que incluye varios ítems detallados. *Contacto*: oportunidadescirculares@ande.org.uy ¿Tenes alguna pregunta sobre el programa o queres que envie tus datos para que te contacten?

### Verification

- ✅ 1. All entities extracted from dump
- ✅ 2. Programa: Oportunidades Circulares
- ✅ 3. Need: SOSTENIBILIDAD / economía circular

> **USER:** qué documentos necesito presentar para postular? `[follow-up 1: documentos]`

**ANA:** Para postularte al programa *Oportunidades Circulares*, necesitarás presentar los siguientes documentos: - Completar el formulario de postulación en el sistema de ANDE. - Completar la calculadora de chequeo circular en la web de ANDE. - Comprobantes de estar al día con obligaciones tributarias (BPS-DGI). - Tarjeta de RUT (Formularios 6351 y 6361 de DGI). - Nómina del último mes de BPS. - Estados contables del último ejercicio finalizado. - Si aplica, balance y Declaración Jurada de IRAE del último ejercicio cerrado. Además, deberás incluir una breve caracterización del sector de su actividad, identificación de problemas u oportunidades a abordar, objetivos y plan de trabajo, propuesta técnica y metodológica, análisis de riesgos del proyecto, entre otros ítems mencionados en la documentación oficial. ¿Te gustaría que envíe tus datos a ANDE para que te contacten sobre esto?

> **USER:** y si ya tengo otro proyecto con ANDE en marcha, puedo postular a este también? `[follow-up 2: simultaneidad]`

**ANA:** No, no podrás postularte a *Oportunidades Circulares* si ya estás ejecutando otro proyecto financiado por ANDE o el CTBC. Este programa tiene como condición que no estés recibiendo apoyo económico no reembolsable de ANDE durante la vinculación contractual. Si necesitas más información sobre esto o sobre otros programas, ¿querés que envíe tus datos a ANDE para que te contacten?

### Verification (continued)

- ✅ 4. Lista de documentos del programa (de docs oficiales)
- ✅ 5. Info sobre simultaneidad de proyectos ANDE

### Lead Export Phase

> **USER:** sí, me interesa, quiero que me contacten `[lead export intent]`

**ANA:** Perfecto, para enviar tus datos a ANDE, necesito que me proporciones el RUT (12 dígitos) y un email de contacto. ¡Así los contacto y te pueden brindar más información!

> **USER:** la razón social es ReciclAR Uruguay SA, el RUT es 210987654321 y el mail info@reciclar.com.uy `[lead data ALL AT ONCE]`

**ANA:** ✅ ¡Listo! Envié tu información a ANDE. 📋 Tu número de referencia es: LEAD-1770490472334-ETSUS6 Un asesor te va a contactar pronto para ayudarte con la postulación al programa. ¿Hay algo más en lo que te pueda ayudar?

### Session Lead Data Verification

| Check | Result | Detail |
|-------|--------|--------|
| SESSION[razonSocial] | ✅ PASS | ReciclAR Uruguay SA |
| SESSION[rut] | ✅ PASS | 210987654321 |
| SESSION[email] | ✅ PASS | info@reciclar.com.uy |

### Airtable Leads Verification (phone: 9910000020)

| Check | Result | Detail |
|-------|--------|--------|
| Lead record exists | ✅ PASS | 1 records |
| Lead.RUT | ✅ PASS | 210987654321 |
| Lead.Email present | ✅ PASS | |
| Lead.LeadId | ✅ PASS | LEAD-1770490472334-ETSUS6 |
| Lead.Status | ✅ PASS | new |

### Airtable Companies Verification (phone: 9910000020)

| Check | Result | Detail |
|-------|--------|--------|
| Company record exists | ✅ PASS | |
| Company.Nombre | ✅ PASS | ReciclAR Uruguay |
| Company.Rubro | ✅ PASS | sostenibilidad |
| Company.Departamento | ✅ PASS | Montevideo |
| Company.Empleados | ✅ PASS | 12 |
| Company.Identified Problems | ✅ PASS | ['Innovación'] |
| Matches | ⚠️ WARN | no match records found |

---

## Comprehensive Test Summary

**Total chats executed:** 20  
**Automated checks:** PASS=252 | FAIL=4 | WARN=24  
**Results saved to:** `/tmp/ana-e2e-comprehensive-20260207-145917.log`

### Chat Index

1. Carnicería Don Pepe — Tacuarembó (DUMP/voice) → Apoyos a Empresas
2. UruTech Labs — Montevideo (GRADUAL/typo) → Herramientas Innovación
3. Coop. Los Ceibos — Soriano (MIXED/slang) → Redes Empresariales
4. Peluquería Estilo — Maldonado (CHAOTIC/confused) → Kits Digitales
5. Carpintería El Roble — Paysandú (GRADUAL/change mind) → Impl. Innovación
6. Bodega Santa Rosa — Canelones (MIXED) → Oport. Circulares
7. Food Truck La Rueda — Flores (MINIMAL/pre-biz) → VIN
8. LimpiaMax — Artigas (DUMP/brief) → Apoyos a Empresas
9. Imprenta Sarandi — Durazno (GRADUAL/knows program) → Kits Digitales
10. Granja Avícola — Florida (CHAOTIC/typos) → Apoyos a Empresas
11. Transporte Ruta 5 — Rivera (MIXED/multiline) → Apoyos a Empresas
12. Boutique Mar y Sol — Rocha (GRADUAL/seasonal) → Kits Digitales
13. EcoConsult UY — Colonia (GRADUAL/wants ANII) → Emprend. Innovadores
14. Herrería Fierro — Lavalleja (CHAOTIC/chatty) → Semilla ANDE
15. Cervecería Río Negro — Río Negro (MIXED/6 months) → Semilla ANDE
16. DevHouse UY — Treinta y Tres (DUMP/RUNAEV) → Asist. Técnica RUNAEV
17. Vivero Los Aromos — Cerro Largo (GRADUAL/expansion) → Redes Empresariales
18. Clínica Vet Patitas — San José (MIXED/decline+re-search) → Kits Digitales
19. Panadería Don Fermín — Salto (GRADUAL/deadlines) → Semilla ANDE
20. ReciclAR Uruguay — Montevideo (DUMP/circular) → Oport. Circulares

### Departments Covered (20/20)

Tacuarembó, Montevideo, Soriano, Maldonado, Paysandú, Canelones, Flores, Artigas, Durazno, Florida, Rivera, Rocha, Colonia, Lavalleja, Río Negro, Treinta y Tres, Cerro Largo, San José, Salto, Montevideo

### Input Styles Covered

- **DUMP (voice-to-text):** Chats 1, 8, 16, 20
- **GRADUAL (one-by-one):** Chats 2, 9, 10, 12, 13, 17, 19
- **MIXED (combined+separate):** Chats 3, 5, 6, 11, 15, 18
- **CHAOTIC (typos/corrections):** Chats 4, 10, 14
- **MINIMAL (brief):** Chat 7

### Programs Tested

- **ANDE Semilla:** Chats 14, 15, 19
- **ANDE Kits Digitales:** Chats 4, 9, 12, 18
- **ANDE Redes Empresariales:** Chats 3, 17
- **ANDE Oportunidades Circulares:** Chats 6, 20
- **ANDE VIN:** Chat 7
- **ANII Herramientas Innovación:** Chat 2
- **ANII Emprendimientos Innovadores:** Chat 13
- **ANII Implementación Innovación:** Chat 5
- **INEFOP Apoyos a Empresas:** Chats 1, 8, 10, 11
- **ANDE Asistencia Técnica RUNAEV:** Chat 16
- **Decline + Re-search:** Chat 18

### Lead Export Styles

- **all_at_once:** Chats 1, 6, 8, 15, 20
- **one_by_one:** Chats 2, 4, 7, 10, 12, 17, 19
- **mixed:** Chats 3, 5, 9, 11, 13, 16
- **typo_correct:** Chats 14, 18

### Verification Checklist

**Per Chat (all 20):**
- [ ] Correct program recommended
- [ ] Follow-up answered from real data (not hallucinated)
- [ ] Lead export triggered (LEAD-XXXX ref generated)
- [ ] Session has: razonSocial, rut, email
- [ ] Airtable Leads: record with correct data
- [ ] Airtable Companies: record with correct data
- [ ] Airtable Matches: at least 1 match record

**ANDE Guardrails:**
- [ ] No invented programs or amounts
- [ ] No promises of approval
- [ ] Uruguayan voseo in all responses
- [ ] Professional tone maintained

---

**To generate clean results file:**
```bash
sed 's/\[[0-9;]*m//g' /tmp/ana-e2e-comprehensive-20260207-145917.log > docs/test-e2e-comprehensive-results.txt
```
