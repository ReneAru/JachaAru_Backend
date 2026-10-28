import { MigrationInterface, QueryRunner } from 'typeorm';

export class Inicial1793144175289 implements MigrationInterface {
  name = 'Inicial1793144175289';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."year_desegregacion_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "year_desegregacion" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."year_desegregacion_status_enum" NOT NULL DEFAULT 'active', "desegregacion_id" integer NOT NULL, "year_id" integer NOT NULL, CONSTRAINT "UQ_adb96f508bb50272bdc06a79a09" UNIQUE ("desegregacion_id", "year_id"), CONSTRAINT "PK_52ccf4f5d836445073af4b249cf" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."desegregacion_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "desegregacion" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."desegregacion_status_enum" NOT NULL DEFAULT 'active', "desagregacion" character varying(50) NOT NULL, "tipo_desegregacion_id" integer NOT NULL, CONSTRAINT "PK_55754bb4854c8f125b75945e5a4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_58e0c12a5a761f3d9c85219859" ON "desegregacion" ("tipo_desegregacion_id") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."tipo_desegregacion_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "tipo_desegregacion" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."tipo_desegregacion_status_enum" NOT NULL DEFAULT 'active', "tipoDesg" character varying(50) NOT NULL, CONSTRAINT "PK_d36eb3f86029e43bd84e93a8402" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."tipo_desegregacion_indicador_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "tipo_desegregacion_indicador" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."tipo_desegregacion_indicador_status_enum" NOT NULL DEFAULT 'active', "indicador_id" integer NOT NULL, "tipo_desegregacion_id" integer NOT NULL, CONSTRAINT "UQ_b871c23cb348d54f2fc0bc4033e" UNIQUE ("indicador_id", "tipo_desegregacion_id"), CONSTRAINT "PK_854735df6f37427dd3c721964ee" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."indicador_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "indicador" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."indicador_status_enum" NOT NULL DEFAULT 'active', "indicador" character varying(150) NOT NULL, "codigo" character varying(30), "unidad" character varying(50), "descripcion" text, CONSTRAINT "UQ_3ee5ecd8d8d475727c4b4cbbdeb" UNIQUE ("codigo"), CONSTRAINT "PK_4fb899a0a74513336667876b0cf" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."indicador_tema_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "indicador_tema" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."indicador_tema_status_enum" NOT NULL DEFAULT 'active', "tema_id" integer NOT NULL, "indicador_id" integer NOT NULL, CONSTRAINT "UQ_73aaf5f37be262d833dbca16498" UNIQUE ("tema_id", "indicador_id"), CONSTRAINT "PK_7a173842aeb42c434a0e508a4a1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_73aaf5f37be262d833dbca1649" ON "indicador_tema" ("tema_id", "indicador_id") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."tema_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "tema" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."tema_status_enum" NOT NULL DEFAULT 'active', "tema" character varying(100) NOT NULL, "categoria_id" integer NOT NULL, CONSTRAINT "PK_737d3af5e90b2418bd0b2faa309" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_12c43ab2027dc363aa46dac983" ON "tema" ("categoria_id") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."respuesta_consulta_compleja_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "respuesta_consulta_compleja" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."respuesta_consulta_compleja_status_enum" NOT NULL DEFAULT 'active', "costo" numeric(10,2) NOT NULL, "consulta_compleja_id" integer NOT NULL, "documento" character varying(500), "detalle" text, CONSTRAINT "PK_48fd2ebeceaaf2d83afc053477f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."consulta_compleja_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."consulta_compleja_estado_enum" AS ENUM('pendiente', 'en_proceso', 'respondida', 'cancelada')`,
    );
    await queryRunner.query(
      `CREATE TABLE "consulta_compleja" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."consulta_compleja_status_enum" NOT NULL DEFAULT 'active', "consulta" character varying(1000) NOT NULL, "categoria_id" integer, "usuario_id" integer NOT NULL, "investigador_id" integer, "estado" "public"."consulta_compleja_estado_enum" NOT NULL DEFAULT 'pendiente', "start_date" date NOT NULL, "end_date" date, CONSTRAINT "PK_cacb1b31d8bccc1c3c36139f727" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."respuesta_consulta_filtro_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "respuesta_consulta_filtro" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."respuesta_consulta_filtro_status_enum" NOT NULL DEFAULT 'active', "costo" numeric(10,2) NOT NULL, "consulta_filtro_id" integer NOT NULL, "documento" character varying(500), "detalle" text, CONSTRAINT "PK_9a2466b311b71b8fec023052295" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."consulta_filtro_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."consulta_filtro_estado_enum" AS ENUM('pendiente', 'en_proceso', 'respondida', 'cancelada')`,
    );
    await queryRunner.query(
      `CREATE TABLE "consulta_filtro" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."consulta_filtro_status_enum" NOT NULL DEFAULT 'active', "usuario_id" integer NOT NULL, "filtro_id" integer NOT NULL, "investigador_id" integer, "estado" "public"."consulta_filtro_estado_enum" NOT NULL DEFAULT 'pendiente', "start_date" date NOT NULL, "end_date" date, CONSTRAINT "PK_9b0092b3c00655e5090b6ac86c4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."respuesta_consulta_rapida_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "respuesta_consulta_rapida" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."respuesta_consulta_rapida_status_enum" NOT NULL DEFAULT 'active', "costo" numeric(10,2) NOT NULL, "consulta_rapida_id" integer NOT NULL, "documento" character varying(500), "detalle" text, CONSTRAINT "PK_41acd41d1efbc6b31c22c0bb073" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."consulta_rapida_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."consulta_rapida_estado_enum" AS ENUM('pendiente', 'en_proceso', 'respondida', 'cancelada')`,
    );
    await queryRunner.query(
      `CREATE TABLE "consulta_rapida" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."consulta_rapida_status_enum" NOT NULL DEFAULT 'active', "usuario_id" integer NOT NULL, "filtro_id" integer NOT NULL, "estado" "public"."consulta_rapida_estado_enum" NOT NULL DEFAULT 'pendiente', "start_date" date NOT NULL, "end_date" date, CONSTRAINT "PK_c5d01d96f44655e29a4124c1c04" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."usuario_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."usuario_rol_enum" AS ENUM('usuario', 'investigador', 'admin')`,
    );
    await queryRunner.query(
      `CREATE TABLE "usuario" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."usuario_status_enum" NOT NULL DEFAULT 'active', "nombres" character varying(50) NOT NULL, "apellidos" character varying(50) NOT NULL, "mail" character varying(100) NOT NULL, "pass" character varying(500) NOT NULL, "rol" "public"."usuario_rol_enum" NOT NULL DEFAULT 'usuario', "google_id" character varying(100), "telegram_id" character varying(100), CONSTRAINT "UQ_01da70386c62a55c6b242670c4f" UNIQUE ("mail"), CONSTRAINT "PK_a56c58e5cabaa04fb2c98d2d7e2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."investigador_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "investigador" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."investigador_status_enum" NOT NULL DEFAULT 'active', "nombre" character varying(50) NOT NULL, "apellido" character varying(50) NOT NULL, "correo" character varying(100) NOT NULL, "especialidad" character varying(150), "biografia" text, "linkedin" character varying(300), "usuario_id" integer, "telegram_id" character varying(50), CONSTRAINT "UQ_b3d06c7d0ea25d6dbfb85eb2bb5" UNIQUE ("correo"), CONSTRAINT "UQ_8312efba33c263ef37e4d836fa9" UNIQUE ("usuario_id"), CONSTRAINT "REL_8312efba33c263ef37e4d836fa" UNIQUE ("usuario_id"), CONSTRAINT "PK_97a6a83f908ec8a05240fc9ac4f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."investigador_area_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "investigador_area" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."investigador_area_status_enum" NOT NULL DEFAULT 'active', "categoria_id" integer NOT NULL, "investigador_id" integer NOT NULL, CONSTRAINT "UQ_6835e5d4ac009f4bde1a77af04f" UNIQUE ("investigador_id", "categoria_id"), CONSTRAINT "PK_50729b53430258f01221017fdf2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."categoria_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "categoria" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."categoria_status_enum" NOT NULL DEFAULT 'active', "categoria" character varying(100) NOT NULL, CONSTRAINT "PK_f027836b77b84fb4c3a374dc70d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."filtro_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "filtro" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."filtro_status_enum" NOT NULL DEFAULT 'active', "categoria_id" integer NOT NULL, "tema_id" integer NOT NULL, "indicador_id" integer NOT NULL, "desegregacion_id" integer NOT NULL, "year_id" integer NOT NULL, "fuente_id" integer NOT NULL, "ficha_metodologica_id" integer NOT NULL, "valor" numeric(20,4), CONSTRAINT "PK_ca02d85369fe850097b91e6c8d4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a4adf68e8d3d24658c2da9ed4c" ON "filtro" ("ficha_metodologica_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3747f2a6c4f4530d9721fcd7fb" ON "filtro" ("fuente_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b93f9b02064c08a8c2c4405664" ON "filtro" ("year_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d8e54f2eeed8de3b020d5f4f3b" ON "filtro" ("desegregacion_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e5d4a1bb71dda14f1c302ecaad" ON "filtro" ("indicador_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ece40111ae89abf9d9324a2b90" ON "filtro" ("tema_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a1066b55be03170e014c0130f0" ON "filtro" ("categoria_id") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ficha_metodologica_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "ficha_metodologica" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."ficha_metodologica_status_enum" NOT NULL DEFAULT 'active', "titulo" character varying(300) NOT NULL, "descripcion" text, "metodologia" text, "fuente_datos" character varying(100), "periodicidad" character varying(100), "version" integer, CONSTRAINT "PK_3f128a917e26f742bb2ba4e958c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."ficha_fuente_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "ficha_fuente" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."ficha_fuente_status_enum" NOT NULL DEFAULT 'active', "fuente_id" integer NOT NULL, "ficha_metodologica_id" integer NOT NULL, CONSTRAINT "UQ_ae5625b0bb0273d4f80152ce191" UNIQUE ("fuente_id", "ficha_metodologica_id"), CONSTRAINT "PK_5a8e7cf0316f41c003ec2150cb7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."fuente_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "fuente" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."fuente_status_enum" NOT NULL DEFAULT 'active', "fuente" character varying(50) NOT NULL, "nombre_completo" character varying(200), "url" character varying(300), CONSTRAINT "PK_2856db1d3e4563e726da9afed62" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."fuente_year_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "fuente_year" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."fuente_year_status_enum" NOT NULL DEFAULT 'active', "year_id" integer NOT NULL, "fuente_id" integer NOT NULL, CONSTRAINT "UQ_6edab38891f907d88c720b9559f" UNIQUE ("fuente_id", "year_id"), CONSTRAINT "PK_22620d4a43a8c06e51d7483f991" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."year_status_enum" AS ENUM('active', 'inactive', 'deleted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "year" ("id" SERIAL NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "status" "public"."year_status_enum" NOT NULL DEFAULT 'active', "year" integer NOT NULL, CONSTRAINT "UQ_034085fd1eae91eb216a9fdb12e" UNIQUE ("year"), CONSTRAINT "PK_506885a7430147dbff28fa689fd" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "year_desegregacion" ADD CONSTRAINT "FK_5382ecfe23f54524868b0945dde" FOREIGN KEY ("desegregacion_id") REFERENCES "desegregacion"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "year_desegregacion" ADD CONSTRAINT "FK_6353bb0745e3016024f69c7691b" FOREIGN KEY ("year_id") REFERENCES "year"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "desegregacion" ADD CONSTRAINT "FK_58e0c12a5a761f3d9c85219859d" FOREIGN KEY ("tipo_desegregacion_id") REFERENCES "tipo_desegregacion"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tipo_desegregacion_indicador" ADD CONSTRAINT "FK_62bceca746ccb47b0cd482e515b" FOREIGN KEY ("indicador_id") REFERENCES "indicador"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tipo_desegregacion_indicador" ADD CONSTRAINT "FK_c75a5a6b182015d62f52a16f111" FOREIGN KEY ("tipo_desegregacion_id") REFERENCES "tipo_desegregacion"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "indicador_tema" ADD CONSTRAINT "FK_ffe461960042df3332b6303f017" FOREIGN KEY ("tema_id") REFERENCES "tema"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "indicador_tema" ADD CONSTRAINT "FK_8259081d96a1b5b315094d894ed" FOREIGN KEY ("indicador_id") REFERENCES "indicador"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tema" ADD CONSTRAINT "FK_12c43ab2027dc363aa46dac9838" FOREIGN KEY ("categoria_id") REFERENCES "categoria"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "respuesta_consulta_compleja" ADD CONSTRAINT "FK_ec680e79dfc851124a58a38338d" FOREIGN KEY ("consulta_compleja_id") REFERENCES "consulta_compleja"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" ADD CONSTRAINT "FK_52df0412986a140d4a0d68131bd" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" ADD CONSTRAINT "FK_4290d8cd51269f9ea79c68ed5ac" FOREIGN KEY ("investigador_id") REFERENCES "investigador"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "respuesta_consulta_filtro" ADD CONSTRAINT "FK_923c12702285c9aef87bb8873aa" FOREIGN KEY ("consulta_filtro_id") REFERENCES "consulta_filtro"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" ADD CONSTRAINT "FK_68a8a3089bcd1ae3d4970a10dfe" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" ADD CONSTRAINT "FK_2066482745a5c24136bb0b1bfb1" FOREIGN KEY ("filtro_id") REFERENCES "filtro"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" ADD CONSTRAINT "FK_faccf10fef522a052416be02596" FOREIGN KEY ("investigador_id") REFERENCES "investigador"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "respuesta_consulta_rapida" ADD CONSTRAINT "FK_cf99a77b47e426e7a00f5b37091" FOREIGN KEY ("consulta_rapida_id") REFERENCES "consulta_rapida"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_rapida" ADD CONSTRAINT "FK_9605d3ecebf67070cf0a897a91d" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_rapida" ADD CONSTRAINT "FK_a47b538d10cd1f370e8bd84e7bd" FOREIGN KEY ("filtro_id") REFERENCES "filtro"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigador" ADD CONSTRAINT "FK_8312efba33c263ef37e4d836fa9" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigador_area" ADD CONSTRAINT "FK_fe82819922e8338ba3f2aa0f621" FOREIGN KEY ("categoria_id") REFERENCES "categoria"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigador_area" ADD CONSTRAINT "FK_606d8081c7d709c4d101b3fdce6" FOREIGN KEY ("investigador_id") REFERENCES "investigador"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" ADD CONSTRAINT "FK_a1066b55be03170e014c0130f00" FOREIGN KEY ("categoria_id") REFERENCES "categoria"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" ADD CONSTRAINT "FK_ece40111ae89abf9d9324a2b90e" FOREIGN KEY ("tema_id") REFERENCES "tema"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" ADD CONSTRAINT "FK_e5d4a1bb71dda14f1c302ecaad3" FOREIGN KEY ("indicador_id") REFERENCES "indicador"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" ADD CONSTRAINT "FK_d8e54f2eeed8de3b020d5f4f3b0" FOREIGN KEY ("desegregacion_id") REFERENCES "desegregacion"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" ADD CONSTRAINT "FK_b93f9b02064c08a8c2c44056642" FOREIGN KEY ("year_id") REFERENCES "year"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" ADD CONSTRAINT "FK_3747f2a6c4f4530d9721fcd7fb6" FOREIGN KEY ("fuente_id") REFERENCES "fuente"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" ADD CONSTRAINT "FK_a4adf68e8d3d24658c2da9ed4c0" FOREIGN KEY ("ficha_metodologica_id") REFERENCES "ficha_metodologica"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ficha_fuente" ADD CONSTRAINT "FK_21f9f4ce76390774dadc3181b7e" FOREIGN KEY ("fuente_id") REFERENCES "fuente"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "ficha_fuente" ADD CONSTRAINT "FK_de9071ccc4b6b56e8bad1687cb3" FOREIGN KEY ("ficha_metodologica_id") REFERENCES "ficha_metodologica"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "fuente_year" ADD CONSTRAINT "FK_e7b6683d662b48034c05591b9dd" FOREIGN KEY ("year_id") REFERENCES "year"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "fuente_year" ADD CONSTRAINT "FK_06a3bb97be773a88d8b95a92afc" FOREIGN KEY ("fuente_id") REFERENCES "fuente"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "fuente_year" DROP CONSTRAINT "FK_06a3bb97be773a88d8b95a92afc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "fuente_year" DROP CONSTRAINT "FK_e7b6683d662b48034c05591b9dd"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ficha_fuente" DROP CONSTRAINT "FK_de9071ccc4b6b56e8bad1687cb3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "ficha_fuente" DROP CONSTRAINT "FK_21f9f4ce76390774dadc3181b7e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" DROP CONSTRAINT "FK_a4adf68e8d3d24658c2da9ed4c0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" DROP CONSTRAINT "FK_3747f2a6c4f4530d9721fcd7fb6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" DROP CONSTRAINT "FK_b93f9b02064c08a8c2c44056642"`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" DROP CONSTRAINT "FK_d8e54f2eeed8de3b020d5f4f3b0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" DROP CONSTRAINT "FK_e5d4a1bb71dda14f1c302ecaad3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" DROP CONSTRAINT "FK_ece40111ae89abf9d9324a2b90e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "filtro" DROP CONSTRAINT "FK_a1066b55be03170e014c0130f00"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigador_area" DROP CONSTRAINT "FK_606d8081c7d709c4d101b3fdce6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigador_area" DROP CONSTRAINT "FK_fe82819922e8338ba3f2aa0f621"`,
    );
    await queryRunner.query(
      `ALTER TABLE "investigador" DROP CONSTRAINT "FK_8312efba33c263ef37e4d836fa9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_rapida" DROP CONSTRAINT "FK_a47b538d10cd1f370e8bd84e7bd"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_rapida" DROP CONSTRAINT "FK_9605d3ecebf67070cf0a897a91d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "respuesta_consulta_rapida" DROP CONSTRAINT "FK_cf99a77b47e426e7a00f5b37091"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" DROP CONSTRAINT "FK_faccf10fef522a052416be02596"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" DROP CONSTRAINT "FK_2066482745a5c24136bb0b1bfb1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_filtro" DROP CONSTRAINT "FK_68a8a3089bcd1ae3d4970a10dfe"`,
    );
    await queryRunner.query(
      `ALTER TABLE "respuesta_consulta_filtro" DROP CONSTRAINT "FK_923c12702285c9aef87bb8873aa"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" DROP CONSTRAINT "FK_4290d8cd51269f9ea79c68ed5ac"`,
    );
    await queryRunner.query(
      `ALTER TABLE "consulta_compleja" DROP CONSTRAINT "FK_52df0412986a140d4a0d68131bd"`,
    );
    await queryRunner.query(
      `ALTER TABLE "respuesta_consulta_compleja" DROP CONSTRAINT "FK_ec680e79dfc851124a58a38338d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tema" DROP CONSTRAINT "FK_12c43ab2027dc363aa46dac9838"`,
    );
    await queryRunner.query(
      `ALTER TABLE "indicador_tema" DROP CONSTRAINT "FK_8259081d96a1b5b315094d894ed"`,
    );
    await queryRunner.query(
      `ALTER TABLE "indicador_tema" DROP CONSTRAINT "FK_ffe461960042df3332b6303f017"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tipo_desegregacion_indicador" DROP CONSTRAINT "FK_c75a5a6b182015d62f52a16f111"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tipo_desegregacion_indicador" DROP CONSTRAINT "FK_62bceca746ccb47b0cd482e515b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "desegregacion" DROP CONSTRAINT "FK_58e0c12a5a761f3d9c85219859d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "year_desegregacion" DROP CONSTRAINT "FK_6353bb0745e3016024f69c7691b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "year_desegregacion" DROP CONSTRAINT "FK_5382ecfe23f54524868b0945dde"`,
    );
    await queryRunner.query(`DROP TABLE "year"`);
    await queryRunner.query(`DROP TYPE "public"."year_status_enum"`);
    await queryRunner.query(`DROP TABLE "fuente_year"`);
    await queryRunner.query(`DROP TYPE "public"."fuente_year_status_enum"`);
    await queryRunner.query(`DROP TABLE "fuente"`);
    await queryRunner.query(`DROP TYPE "public"."fuente_status_enum"`);
    await queryRunner.query(`DROP TABLE "ficha_fuente"`);
    await queryRunner.query(`DROP TYPE "public"."ficha_fuente_status_enum"`);
    await queryRunner.query(`DROP TABLE "ficha_metodologica"`);
    await queryRunner.query(
      `DROP TYPE "public"."ficha_metodologica_status_enum"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_a1066b55be03170e014c0130f0"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_ece40111ae89abf9d9324a2b90"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e5d4a1bb71dda14f1c302ecaad"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_d8e54f2eeed8de3b020d5f4f3b"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b93f9b02064c08a8c2c4405664"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3747f2a6c4f4530d9721fcd7fb"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_a4adf68e8d3d24658c2da9ed4c"`,
    );
    await queryRunner.query(`DROP TABLE "filtro"`);
    await queryRunner.query(`DROP TYPE "public"."filtro_status_enum"`);
    await queryRunner.query(`DROP TABLE "categoria"`);
    await queryRunner.query(`DROP TYPE "public"."categoria_status_enum"`);
    await queryRunner.query(`DROP TABLE "investigador_area"`);
    await queryRunner.query(
      `DROP TYPE "public"."investigador_area_status_enum"`,
    );
    await queryRunner.query(`DROP TABLE "investigador"`);
    await queryRunner.query(`DROP TYPE "public"."investigador_status_enum"`);
    await queryRunner.query(`DROP TABLE "usuario"`);
    await queryRunner.query(`DROP TYPE "public"."usuario_rol_enum"`);
    await queryRunner.query(`DROP TYPE "public"."usuario_status_enum"`);
    await queryRunner.query(`DROP TABLE "consulta_rapida"`);
    await queryRunner.query(`DROP TYPE "public"."consulta_rapida_estado_enum"`);
    await queryRunner.query(`DROP TYPE "public"."consulta_rapida_status_enum"`);
    await queryRunner.query(`DROP TABLE "respuesta_consulta_rapida"`);
    await queryRunner.query(
      `DROP TYPE "public"."respuesta_consulta_rapida_status_enum"`,
    );
    await queryRunner.query(`DROP TABLE "consulta_filtro"`);
    await queryRunner.query(`DROP TYPE "public"."consulta_filtro_estado_enum"`);
    await queryRunner.query(`DROP TYPE "public"."consulta_filtro_status_enum"`);
    await queryRunner.query(`DROP TABLE "respuesta_consulta_filtro"`);
    await queryRunner.query(
      `DROP TYPE "public"."respuesta_consulta_filtro_status_enum"`,
    );
    await queryRunner.query(`DROP TABLE "consulta_compleja"`);
    await queryRunner.query(
      `DROP TYPE "public"."consulta_compleja_estado_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."consulta_compleja_status_enum"`,
    );
    await queryRunner.query(`DROP TABLE "respuesta_consulta_compleja"`);
    await queryRunner.query(
      `DROP TYPE "public"."respuesta_consulta_compleja_status_enum"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_12c43ab2027dc363aa46dac983"`,
    );
    await queryRunner.query(`DROP TABLE "tema"`);
    await queryRunner.query(`DROP TYPE "public"."tema_status_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_73aaf5f37be262d833dbca1649"`,
    );
    await queryRunner.query(`DROP TABLE "indicador_tema"`);
    await queryRunner.query(`DROP TYPE "public"."indicador_tema_status_enum"`);
    await queryRunner.query(`DROP TABLE "indicador"`);
    await queryRunner.query(`DROP TYPE "public"."indicador_status_enum"`);
    await queryRunner.query(`DROP TABLE "tipo_desegregacion_indicador"`);
    await queryRunner.query(
      `DROP TYPE "public"."tipo_desegregacion_indicador_status_enum"`,
    );
    await queryRunner.query(`DROP TABLE "tipo_desegregacion"`);
    await queryRunner.query(
      `DROP TYPE "public"."tipo_desegregacion_status_enum"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_58e0c12a5a761f3d9c85219859"`,
    );
    await queryRunner.query(`DROP TABLE "desegregacion"`);
    await queryRunner.query(`DROP TYPE "public"."desegregacion_status_enum"`);
    await queryRunner.query(`DROP TABLE "year_desegregacion"`);
    await queryRunner.query(
      `DROP TYPE "public"."year_desegregacion_status_enum"`,
    );
  }
}
