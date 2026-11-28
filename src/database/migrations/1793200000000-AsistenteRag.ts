import { MigrationInterface, QueryRunner } from 'typeorm';

export class AsistenteRag1793200000000 implements MigrationInterface {
  name = 'AsistenteRag1793200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "fragmento_rag" ("id" SERIAL NOT NULL, "clave" character varying(80) NOT NULL, "origen" character varying(20) NOT NULL, "origen_id" integer NOT NULL, "titulo" character varying(300) NOT NULL, "contenido" text NOT NULL, "huella" character varying(64) NOT NULL, "embedding" real array NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_fragmento_rag_clave" UNIQUE ("clave"), CONSTRAINT "PK_fragmento_rag" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "fragmento_rag"`);
  }
}
