import { MigrationInterface, QueryRunner } from 'typeorm';

export class Tickets1793151452206 implements MigrationInterface {
  name = 'Tickets1793151452206';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."mensaje_consulta_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "mensaje_consulta" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."mensaje_consulta_status_enum" NOT NULL DEFAULT 'active', "tipo" character varying(10) NOT NULL, "consulta_id" integer NOT NULL, "autor_id" integer NOT NULL, "texto" text NOT NULL, CONSTRAINT "PK_07e2ef1706cd9535aded3d5cd45" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_371f2075d0505a1ba891780313" ON "mensaje_consulta" ("tipo", "consulta_id") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."evento_consulta_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "evento_consulta" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."evento_consulta_status_enum" NOT NULL DEFAULT 'active', "tipo" character varying(10) NOT NULL, "consulta_id" integer NOT NULL, "actor_id" integer, "accion" character varying(40) NOT NULL, "detalle" text, CONSTRAINT "PK_b142ed7f52e0787263af5b11010" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_bf82e2dd975304e1d66f44468b" ON "evento_consulta" ("tipo", "consulta_id") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."colaborador_consulta_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "colaborador_consulta" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."colaborador_consulta_status_enum" NOT NULL DEFAULT 'active', "tipo" character varying(10) NOT NULL, "consulta_id" integer NOT NULL, "investigador_id" integer NOT NULL, CONSTRAINT "UQ_5ff9c1abb71727ca60394ddbc5f" UNIQUE ("tipo", "consulta_id", "investigador_id"), CONSTRAINT "PK_62ef2629484467c3b1130d6695a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" ADD "codigo" character varying(20)`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" ADD CONSTRAINT "UQ_29bbed37d7025e2341741321e28" UNIQUE ("codigo")`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."consulta_compleja_prioridad_enum" AS ENUM('baja', 'media', 'alta', 'urgente')`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" ADD "prioridad" "public"."consulta_compleja_prioridad_enum" NOT NULL DEFAULT 'media'`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" ADD "fecha_compromiso" date`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" ADD "alerta_vencida" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" ADD "codigo" character varying(20)`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" ADD CONSTRAINT "UQ_93aa3cbe8b73d019beb3592c2e7" UNIQUE ("codigo")`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."consulta_filtro_prioridad_enum" AS ENUM('baja', 'media', 'alta', 'urgente')`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" ADD "prioridad" "public"."consulta_filtro_prioridad_enum" NOT NULL DEFAULT 'media'`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" ADD "fecha_compromiso" date`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" ADD "alerta_vencida" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_rapida" ADD "codigo" character varying(20)`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_rapida" ADD CONSTRAINT "UQ_97cd3f1cb0dc1077b603570bd89" UNIQUE ("codigo")`,
    );
    await queryRunner.query(
      `ALTER TABLE "mensaje_consulta" ADD CONSTRAINT "FK_e9826ae3fab13954f46747de93f" FOREIGN KEY ("autor_id") REFERENCES "usuario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "evento_consulta" ADD CONSTRAINT "FK_699e7268f8df5d3e98de51a8abc" FOREIGN KEY ("actor_id") REFERENCES "usuario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "colaborador_consulta" ADD CONSTRAINT "FK_83eee01446a67a7949e2c0e7217" FOREIGN KEY ("investigador_id") REFERENCES "investigador"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    // Secuencia de tickets y código para las consultas existentes, en orden de creación.
    await queryRunner.query(`CREATE SEQUENCE IF NOT EXISTS "ticket_seq"`);
    await queryRunner.query(`
            WITH todas AS (
                SELECT 'consulta_rapida' AS tabla, id, "createdAt" FROM "consulta_rapida"
                UNION ALL SELECT 'consulta_filtro', id, "createdAt" FROM "consulta_filtro"
                UNION ALL SELECT 'consulta_compleja', id, "createdAt" FROM "consulta_compleja"
            )
            SELECT tabla, id, 'JA-' || to_char("createdAt", 'YYYY') || '-' || lpad(row_number() OVER (ORDER BY "createdAt", tabla, id)::text, 4, '0') AS codigo
            INTO TEMP TABLE codigos_ticket FROM todas`);
    for (const tabla of [
      'consulta_rapida',
      'consulta_filtro',
      'consulta_compleja',
    ]) {
      await queryRunner.query(
        `UPDATE "${tabla}" t SET codigo = c.codigo FROM codigos_ticket c WHERE c.tabla = '${tabla}' AND c.id = t.id`,
      );
    }
    await queryRunner.query(
      `SELECT setval('ticket_seq', GREATEST((SELECT count(*) FROM codigos_ticket), 1), (SELECT count(*) FROM codigos_ticket) > 0)`,
    );
    await queryRunner.query(`DROP TABLE codigos_ticket`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP SEQUENCE IF EXISTS "ticket_seq"`);
    await queryRunner.query(
      `ALTER TABLE "colaborador_consulta" DROP CONSTRAINT "FK_83eee01446a67a7949e2c0e7217"`,
    );
    await queryRunner.query(
      `ALTER TABLE "evento_consulta" DROP CONSTRAINT "FK_699e7268f8df5d3e98de51a8abc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "mensaje_consulta" DROP CONSTRAINT "FK_e9826ae3fab13954f46747de93f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_rapida" DROP CONSTRAINT "UQ_97cd3f1cb0dc1077b603570bd89"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_rapida" DROP COLUMN "codigo"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" DROP COLUMN "alerta_vencida"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" DROP COLUMN "fecha_compromiso"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" DROP COLUMN "prioridad"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."consulta_filtro_prioridad_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" DROP CONSTRAINT "UQ_93aa3cbe8b73d019beb3592c2e7"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" DROP COLUMN "codigo"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" DROP COLUMN "alerta_vencida"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" DROP COLUMN "fecha_compromiso"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" DROP COLUMN "prioridad"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."consulta_compleja_prioridad_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" DROP CONSTRAINT "UQ_29bbed37d7025e2341741321e28"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" DROP COLUMN "codigo"`,
    );
    await queryRunner.query(`DROP TABLE "colaborador_consulta"`);
    await queryRunner.query(
      `DROP TYPE "public"."colaborador_consulta_status_enum"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_bf82e2dd975304e1d66f44468b"`,
    );
    await queryRunner.query(`DROP TABLE "evento_consulta"`);
    await queryRunner.query(`DROP TYPE "public"."evento_consulta_status_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_371f2075d0505a1ba891780313"`,
    );
    await queryRunner.query(`DROP TABLE "mensaje_consulta"`);
    await queryRunner.query(
      `DROP TYPE "public"."mensaje_consulta_status_enum"`,
    );
  }
}
