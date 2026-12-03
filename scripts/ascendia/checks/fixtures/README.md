# Fixtures voor de controles

Elke controle in `scripts/ascendia/checks/` met een map `fixtures/<naam>/` heeft een zelftest:
`node scripts/ascendia/checks/<naam>.mjs --zelftest`.

- `goed/` is een klein voorbeeld dat groen moet geven.
- `fout/` is een klein voorbeeld dat rood moet geven, met een melding die bestand en regel noemt.

`verify.mjs` draait de zelftest vóór de controle zelf. Een controle die haar eigen voorbeeld niet meer vangt, is daarmee zelf rood.
