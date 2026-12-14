import { Test } from '@nestjs/testing';
import { PaymentGateway, TransactionStatus } from '@prisma/client';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { PrismaService } from '../../shared/prisma/prisma.service';

describe('P0-5 DB-Level Global UTR Partial Unique Index (Postgres)', () => {
  let prisma: PrismaService;
  let orderId: string;
  const createdTxIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule],
    }).compile();
    prisma = moduleRef.get(PrismaService);
    await prisma.$connect();

    const order = await prisma.order.findFirst({ select: { id: true } });
    if (!order) {
      throw new Error('Seeded order required for UTR DB index test');
    }
    orderId = order.id;
  });

  afterEach(async () => {
    if (createdTxIds.length > 0) {
      await prisma.paymentTransaction.deleteMany({
        where: { id: { in: [...createdTxIds] } },
      });
      createdTxIds.length = 0;
    }
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('blocks raw SQL duplicate active UTR insert at PostgreSQL index level', async () => {
    const utr = `DBIDX-${Date.now()}`;
    const tx1 = await prisma.paymentTransaction.create({
      data: {
        orderId,
        gateway: PaymentGateway.BANK_TRANSFER_NEFT_RTGS,
        utrNumber: utr,
        amountInr: 1000,
        status: TransactionStatus.PROCESSING,
      },
    });
    createdTxIds.push(tx1.id);

    await expect(
      prisma.$executeRaw`
        INSERT INTO payment_transactions (id, order_id, gateway, utr_number, amount_inr, currency, status, created_at, updated_at)
        VALUES (gen_random_uuid()::text, ${orderId}, 'BANK_TRANSFER_NEFT_RTGS', ${utr}, 1000, 'INR', 'PROCESSING', now(), now())
      `,
    ).rejects.toThrow(/23505|unique/i);
  });

  it('allows multiple NULL UTR rows and allows re-submission after FAILED status', async () => {
    const tNull1 = await prisma.paymentTransaction.create({
      data: {
        orderId,
        gateway: PaymentGateway.RAZORPAY,
        utrNumber: null,
        amountInr: 500,
        status: TransactionStatus.PROCESSING,
      },
    });
    const tNull2 = await prisma.paymentTransaction.create({
      data: {
        orderId,
        gateway: PaymentGateway.RAZORPAY,
        utrNumber: null,
        amountInr: 500,
        status: TransactionStatus.PROCESSING,
      },
    });
    createdTxIds.push(tNull1.id, tNull2.id);

    const utr = `DBFAIL-${Date.now()}`;
    const failedTx = await prisma.paymentTransaction.create({
      data: {
        orderId,
        gateway: PaymentGateway.BANK_TRANSFER_NEFT_RTGS,
        utrNumber: utr,
        amountInr: 500,
        status: TransactionStatus.FAILED,
      },
    });
    const retryTx = await prisma.paymentTransaction.create({
      data: {
        orderId,
        gateway: PaymentGateway.BANK_TRANSFER_NEFT_RTGS,
        utrNumber: utr,
        amountInr: 500,
        status: TransactionStatus.PROCESSING,
      },
    });
    createdTxIds.push(failedTx.id, retryTx.id);
    expect(retryTx.utrNumber).toBe(utr);
  });
});
