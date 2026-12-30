import { PGlite } from "@electric-sql/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, expect, it } from "vitest";
import config from "../drizzle.config.ts";
import { and, eq, sql } from "drizzle-orm";
import { createSelectSchema, createInsertSchema } from "drizzle-zod";
import {
  category,
  models,
  modelIdentifiers,
  technicalSources,
} from "../drizzle/schema/catalog.ts";
import { memorySpecs } from "../drizzle/schema/specifications.ts";
import {
  memoryComposition,
  memorySpecsSchema,
  technicalSourceSchema,
  motherboardSpecsSchema,
} from "../src/features/catalog/specifications.ts";

const client = new PGlite();
const db = drizzle(client);
const migrations = { migrationsFolder: config.out };
const kitFixture = `SET search_path TO kurotech;
 INSERT INTO technical_sources(id,kind,reference,locator,version) VALUES('s','manual','Manual','p. 3','v1');
 INSERT INTO product_families(id,brand,name) VALUES('f','Marca','Linha');
 INSERT INTO models(id,family_id,category,title,units_per_kit,kit_source_id) VALUES('ram','f','memory','RAM',2,'s');
 INSERT INTO model_spec_revisions(model_id,revision,created_by) VALUES('ram',1,gen_random_uuid());
 INSERT INTO memory_specs(model_id,revision,module_capacity_gb_state,module_capacity_gb,module_capacity_gb_source_id) VALUES('ram',1,'present',16,'s');`;
beforeAll(async () => {
  await migrate(db, migrations);
  await client.exec(kitFixture);
  await client.exec(`INSERT INTO models(id,family_id,category,title) VALUES ('cpu','f','cpu','CPU'),('mb','f','motherboard','Placa');
 INSERT INTO model_spec_revisions(model_id,revision,created_by) SELECT id,1,gen_random_uuid() FROM models WHERE id IN ('cpu','mb');
 INSERT INTO cpu_specs(model_id,revision,socket_state,socket,socket_source_id) VALUES('cpu',1,'present','AM5','s');
 INSERT INTO motherboard_specs(model_id,revision,memory_slots_state,memory_slots,memory_slots_source_id) VALUES('mb',1,'present',4,'s');
 INSERT INTO model_inclusions(model_id,revision,role,state,source_id) VALUES('cpu',1,'cooling','absent','s');
 INSERT INTO model_identifiers(model_id,kind,value) VALUES('cpu','gtin','00123456'),('mb','gtin','00123456');`);
}, 30000);
afterAll(async () => {
  await client.close();
});
it.each(["\t\r\n", "\u00a0\u2003", "\ufeff"])(
  "rejeita evidência em branco no domínio e no SQL (%#)",
  async (value) => {
    const source = { kind: "manual", reference: value };
    expect(technicalSourceSchema.safeParse(source).success).toBe(false);
    expect(
      motherboardSpecsSchema.safeParse({
        socket: { value, source: { ...source, reference: "Manual" } },
      }).success,
    ).toBe(false);
    await expect(
      client.query(
        "INSERT INTO technical_sources(id,kind,reference,locator,version) VALUES('blank','manual',$1,'p','v')",
        [value],
      ),
    ).rejects.toMatchObject({ code: "23514" });
    await expect(
      client.query(
        "UPDATE motherboard_specs SET socket=$1,socket_state='present',socket_source_id='s' WHERE model_id='mb'",
        [value],
      ),
    ).rejects.toMatchObject({ code: "23514" });
  },
);
it("atualiza uma base populada em 0001 sem perder o kit ou desproteger a ficha antiga", async () => {
  const previous = new PGlite();
  try {
    const [identity, specs, history, categories] =
      readMigrationFiles(migrations);
    await previous.exec(identity.sql.join("\n"));
    await previous.exec(specs.sql.join("\n"));
    await previous.exec(kitFixture);
    await expect(
      previous.transaction(async (tx) => {
        await tx.exec(`UPDATE model_spec_revisions SET created_at='2020-01-01Z',
        published_at='2021-01-01Z',published_by=gen_random_uuid(),
        withdrawn_at='2023-01-01Z',withdrawn_by=gen_random_uuid() WHERE model_id='ram';
        INSERT INTO model_spec_revisions(model_id,revision,created_by,created_at,published_by,published_at)
        VALUES ('ram',2,gen_random_uuid(),'2020-01-01Z',gen_random_uuid(),'2022-01-01Z')`);
        await tx.exec(history.sql.join("\n"));
      }),
    ).rejects.toMatchObject({
      code: "23514",
      message: "Overlapping specification revisions",
    });
    await previous.exec(
      "UPDATE model_spec_revisions SET published_by=gen_random_uuid(),published_at=now() WHERE model_id='ram'",
    );
    await previous.exec(history.sql.join("\n"));
    await previous.exec(categories.sql.join("\n"));
    const values = await previous.query(
      "SELECT unnest(enum_range(NULL::kurotech.category))::text AS value",
    );
    expect(values.rows.map((row) => row.value)).toEqual(category.enumValues);
    await expect(
      previous.exec(
        "UPDATE kurotech.models SET units_per_kit=4 WHERE id='ram'",
      ),
    ).rejects.toMatchObject({ code: "23514" });
    await expect(
      previous.exec("DELETE FROM kurotech.memory_specs WHERE model_id='ram'"),
    ).rejects.toMatchObject({ code: "23514" });
    expect(
      (
        await previous.query(
          "SELECT units_per_kit,module_capacity_gb FROM kurotech.models JOIN kurotech.memory_specs ON id=model_id",
        )
      ).rows,
    ).toEqual([{ units_per_kit: 2, module_capacity_gb: 16 }]);
  } finally {
    await previous.close();
  }
}, 30000);
it("reaplica o histórico sem perder zeros ou colisões entre modelos", async () => {
  await migrate(db, migrations);
  expect(
    (
      await client.query(
        "SELECT normalized FROM model_identifiers WHERE kind='gtin'",
      )
    ).rows,
  ).toEqual([{ normalized: "00123456" }, { normalized: "00123456" }]);
});
it.each([
  ["23514", "UPDATE models SET units_per_kit=2 WHERE id='cpu'"],
  ["23514", "UPDATE models SET units_per_kit=NULL WHERE id='ram'"],
  ["23514", "UPDATE models SET category='storage' WHERE id='ram'"],
  ["23514", "UPDATE models SET subcategory='ssd' WHERE id='cpu'"],
  [
    "23505",
    "INSERT INTO model_identifiers(model_id,kind,value) VALUES('cpu','gtin',' 00123456 ')",
  ],
  ["23503", "INSERT INTO cpu_specs(model_id,revision) VALUES('mb',1)"],
  ["23503", "INSERT INTO memory_specs(model_id,revision) VALUES('ram',2)"],
  [
    "23514",
    "UPDATE memory_specs SET module_capacity_gb=0 WHERE model_id='ram'",
  ],
  [
    "23514",
    "UPDATE motherboard_specs SET socket_state='absent' WHERE model_id='mb'",
  ],
  ["23514", "UPDATE cpu_specs SET socket_state='unknown' WHERE model_id='cpu'"],
  ["23514", "UPDATE cpu_specs SET socket_source_id=NULL WHERE model_id='cpu'"],
  ["23514", "UPDATE model_inclusions SET source_id=NULL WHERE model_id='cpu'"],
  [
    "23514",
    "INSERT INTO technical_sources(id,kind,reference,locator) VALUES('no-date','manual','Manual','p. 2')",
  ],
  ["23514", "UPDATE technical_sources SET version='v2' WHERE id='s'"],
  ["23514", "UPDATE product_families SET id='changed' WHERE id='f'"],
])("rejeita %s em %s", async (code, statement) => {
  await expect(client.exec(statement)).rejects.toMatchObject({ code });
});
it("nega acesso sem política até para leitor com SELECT", async () => {
  await client.exec(
    "CREATE ROLE reader; GRANT USAGE ON SCHEMA kurotech TO reader; GRANT SELECT ON ALL TABLES IN SCHEMA kurotech TO reader; SET ROLE reader",
  );
  try {
    const tables = await client.query(
      "SELECT tablename,rowsecurity FROM pg_tables WHERE schemaname='kurotech'",
    );
    expect(tables.rows).toHaveLength(9);
    for (const table of tables.rows) {
      expect(table.rowsecurity).toBe(true);
      expect(
        (await client.query('SELECT * FROM kurotech."' + table.tablename + '"'))
          .rows,
      ).toEqual([]);
    }
  } finally {
    await client.exec("RESET ROLE");
  }
});
it("valida a linha física e reutiliza a composição de kits do catálogo", async () => {
  const [row] = await db
    .select({ model: models, spec: memorySpecs, source: technicalSources })
    .from(models)
    .innerJoin(memorySpecs, eq(models.id, memorySpecs.modelId))
    .innerJoin(
      technicalSources,
      eq(memorySpecs.moduleCapacityGbSourceId, technicalSources.id),
    )
    .where(and(eq(models.id, "ram"), eq(memorySpecs.revision, 1)));
  const { unitsPerKit } = createSelectSchema(models).parse(row.model);
  const { moduleCapacityGb } = createSelectSchema(memorySpecs).parse(row.spec);
  const source = createSelectSchema(technicalSources)
    .pick({ kind: true, reference: true })
    .parse(row.source);
  const technical = memorySpecsSchema.parse({
    moduleCapacity: { unit: "GB", value: moduleCapacityGb, source },
  });
  expect(memoryComposition({ unitsPerKit, technical }, 2)).toEqual({
    slots: 4,
    capacityGb: 64,
  });
});
it("exclui a coluna gerada da entrada e protege a edição por versão", async () => {
  const input = createInsertSchema(modelIdentifiers).strict();
  const code = { modelId: "mb", kind: "mpn", value: "abc-01" };
  expect(input.safeParse({ ...code, normalized: "outra" }).success).toBe(false);
  expect(
    await db
      .insert(modelIdentifiers)
      .values(input.parse(code))
      .returning({ code: modelIdentifiers.normalized }),
  ).toEqual([{ code: "ABC-01" }]);
  const archive = () =>
    db
      .update(models)
      .set({ status: "archived", lockVersion: sql`${models.lockVersion}+1` })
      .where(and(eq(models.id, "mb"), eq(models.lockVersion, 1)))
      .returning({ id: models.id });
  expect(await archive()).toEqual([{ id: "mb" }]);
  expect(await archive()).toEqual([]);
});
it("preserva o kit publicado mesmo após arquivamento e nova revisão editorial", async () => {
  await client.exec(`INSERT INTO models(id,family_id,category,title) VALUES('kit','f','memory','Rascunho');
 UPDATE models SET units_per_kit=2, kit_source_id='s',status='published' WHERE id='kit';
 UPDATE models SET status='archived',title='Kit atualizado' WHERE id='kit';
 UPDATE models SET status='in-review' WHERE id='kit'`);
  for (const change of [
    "units_per_kit=4",
    "color='red'",
    "identity_locked=false",
    "hardware_revision='2'",
  ]) {
    await expect(
      client.exec(`UPDATE models SET ${change} WHERE id='kit'`),
    ).rejects.toMatchObject({ code: "23514" });
  }
  await expect(
    client.exec("DELETE FROM models WHERE id='kit'"),
  ).rejects.toMatchObject({ code: "23514" });
  expect(
    (
      await client.query(
        "SELECT units_per_kit,title FROM models WHERE id='kit'",
      )
    ).rows,
  ).toEqual([{ units_per_kit: 2, title: "Kit atualizado" }]);
});
it("não permite reutilizar um ID publicado sem ficha nem códigos", async () => {
  await client.exec(
    "INSERT INTO models(id,family_id,category,title,status) VALUES('stable','f','cpu','CPU','published')",
  );
  await expect(
    client.exec("DELETE FROM models WHERE id='stable'"),
  ).rejects.toMatchObject({ code: "23514" });
});
it("exige autoria vinculada ao instante de cada ação e impede agendamento ou sobreposição", async () => {
  await client.exec(`INSERT INTO models(id,family_id,category,title) VALUES ('dates','f','memory','RAM');
 INSERT INTO model_spec_revisions(model_id,revision,created_by,created_at)
 VALUES('dates',1,gen_random_uuid(),'2020-01-01Z'),('dates',2,gen_random_uuid(),'2020-01-01Z')`);
  for (const change of [
    "published_at=now()",
    "published_by=gen_random_uuid()",
    "published_at=now()+interval '1 day',published_by=gen_random_uuid()",
  ]) {
    await expect(
      client.exec(
        `UPDATE model_spec_revisions SET ${change} WHERE model_id='dates' AND revision=1`,
      ),
    ).rejects.toMatchObject({ code: "23514" });
  }
  await client.exec(
    "UPDATE model_spec_revisions SET published_at='2021-01-01Z',published_by=gen_random_uuid() WHERE model_id='dates' AND revision=1",
  );
  await expect(
    client.exec(
      "UPDATE models SET units_per_kit=4,kit_source_id='s' WHERE id='dates'",
    ),
  ).rejects.toMatchObject({ code: "23514" });
  for (const change of [
    "withdrawn_at=now()",
    "withdrawn_at=now()+interval '1 day',withdrawn_by=gen_random_uuid()",
    "withdrawn_at=now(),withdrawn_by=gen_random_uuid(),published_by=gen_random_uuid()",
  ]) {
    await expect(
      client.exec(
        `UPDATE model_spec_revisions SET ${change} WHERE model_id='dates' AND revision=1`,
      ),
    ).rejects.toMatchObject({ code: "23514" });
  }
  await client.exec(
    "UPDATE model_spec_revisions SET withdrawn_at='2022-01-01Z',withdrawn_by=gen_random_uuid() WHERE model_id='dates' AND revision=1",
  );
  await expect(
    client.exec(
      "UPDATE model_spec_revisions SET published_at='2021-06-01Z',published_by=gen_random_uuid() WHERE model_id='dates' AND revision=2",
    ),
  ).rejects.toMatchObject({ code: "23514" });
  await client.exec(
    "UPDATE model_spec_revisions SET published_at='2022-01-01Z',published_by=gen_random_uuid() WHERE model_id='dates' AND revision=2",
  );
});
it("preserva a ficha publicada ao substituir a revisão", async () => {
  await client.exec(`INSERT INTO models(id,family_id,category,title) VALUES ('history','f','cpu','CPU B');
 INSERT INTO model_spec_revisions(model_id,revision,created_by) VALUES('history',1,gen_random_uuid()),('history',2,gen_random_uuid());
 INSERT INTO cpu_specs(model_id,revision,socket_state,socket,socket_source_id) VALUES('history',1,'present','AM5','s'),('history',2,'present','AM4','s');
 INSERT INTO model_inclusions(model_id,revision,role) VALUES('history',1,'cooling');
 UPDATE model_spec_revisions SET published_at=now(),published_by=gen_random_uuid() WHERE model_id='history' AND revision=1`);
  await expect(
    client.exec(
      "UPDATE model_spec_revisions SET published_at=now(),published_by=gen_random_uuid() WHERE model_id='history' AND revision=2",
    ),
  ).rejects.toMatchObject({ code: "23505" });
  const replaceRevision = (author) =>
    client.transaction(async (tx) => {
      await tx.exec(
        "UPDATE model_spec_revisions SET withdrawn_at=now(),withdrawn_by=gen_random_uuid() WHERE model_id='history' AND revision=1",
      );
      await tx.query(
        "UPDATE model_spec_revisions SET published_at=now(),published_by=$1 WHERE model_id='history' AND revision=2",
        [author],
      );
    });
  await expect(replaceRevision(null)).rejects.toMatchObject({ code: "23514" });
  expect(
    (
      await client.query(
        "SELECT revision FROM model_spec_revisions WHERE model_id='history' AND published_at IS NOT NULL AND withdrawn_at IS NULL",
      )
    ).rows,
  ).toEqual([{ revision: 1 }]);
  await replaceRevision("00000000-0000-4000-8000-000000000002");
  for (const statement of [
    "UPDATE cpu_specs SET socket='AM4' WHERE model_id='history' AND revision=1",
    "DELETE FROM model_inclusions WHERE model_id='history'",
    "INSERT INTO model_inclusions(model_id,revision,role) VALUES('history',2,'graphics')",
    "UPDATE model_spec_revisions SET published_at=NULL WHERE model_id='history' AND revision=2",
  ])
    await expect(client.exec(statement)).rejects.toMatchObject({
      code: "23514",
    });
  expect(
    (
      await client.query(
        "SELECT socket FROM cpu_specs WHERE model_id='history' ORDER BY revision",
      )
    ).rows,
  ).toEqual([{ socket: "AM5" }, { socket: "AM4" }]);
});
