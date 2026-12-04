import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('idempotency_requests')
export class IdempotencyRequest {
  @PrimaryColumn({ type: 'char', length: 64 })
  claimId: string;

  @Column({ type: 'char', length: 64 })
  fingerprint: string;

  @Column({ type: 'int', nullable: true })
  resourceId: number | null;
}
