const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const [customers, records, payments, readyCustomers, appSettings] = await Promise.all([
    prisma.customer.count(),
    prisma.monthlyRecord.count(),
    prisma.payment.count(),
    prisma.readyCustomer.count(),
    prisma.appSetting.count()
  ]);

  console.log({ customers, records, payments, readyCustomers, appSettings });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
