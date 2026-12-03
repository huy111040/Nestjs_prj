import { Entity, PrimaryColumn } from 'typeorm';

@Entity('document_numbers')
export class DocumentNumber {
  @PrimaryColumn({ type: 'varchar', length: 12 })
  prefix: string;
}
