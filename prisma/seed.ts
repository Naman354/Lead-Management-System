import { PrismaClient, SubscriptionStatus } from "@prisma/client";

const prisma = new PrismaClient();

const SERVICES = [
  { slug: "service-1", name: "Service 1" },
  { slug: "service-2", name: "Service 2" },
  { slug: "service-3", name: "Service 3" },
] as const;

const PROVIDERS = [
  { id: "provider-1", name: "Provider 1", serviceSlugs: ["service-1", "service-3"] },
  { id: "provider-2", name: "Provider 2", serviceSlugs: ["service-1", "service-3"] },
  { id: "provider-3", name: "Provider 3", serviceSlugs: ["service-1", "service-3"] },
  { id: "provider-4", name: "Provider 4", serviceSlugs: ["service-1", "service-3"] },
  { id: "provider-5", name: "Provider 5", serviceSlugs: ["service-2", "service-3"] },
  { id: "provider-6", name: "Provider 6", serviceSlugs: ["service-2", "service-3"] },
  { id: "provider-7", name: "Provider 7", serviceSlugs: ["service-2", "service-3"] },
  { id: "provider-8", name: "Provider 8", serviceSlugs: ["service-2", "service-3"] },
] as const;

async function main() {
  const serviceBySlug = new Map<string, string>();

  for (const service of SERVICES) {
    const record = await prisma.service.upsert({
      where: { slug: service.slug },
      update: { name: service.name },
      create: {
        slug: service.slug,
        name: service.name,
      },
    });
    serviceBySlug.set(record.slug, record.id);

    await prisma.allocationCursor.upsert({
      where: { serviceId: record.id },
      update: {},
      create: {
        serviceId: record.id,
        position: 0,
      },
    });
  }

  for (const provider of PROVIDERS) {
    const serviceConnections = provider.serviceSlugs.map((slug) => {
      const id = serviceBySlug.get(slug);
      if (!id) {
        throw new Error(`Missing seeded service for slug: ${slug}`);
      }
      return { id };
    });

    await prisma.provider.upsert({
      where: { id: provider.id },
      update: {
        name: provider.name,
        services: {
          set: serviceConnections,
        },
      },
      create: {
        id: provider.id,
        name: provider.name,
        isActive: true,
        monthlyQuota: 10,
        monthlyQuotaUsed: 0,
        subscriptionStatus: SubscriptionStatus.ACTIVE,
        services: {
          connect: serviceConnections,
        },
      },
    });
  }

  const [serviceCount, providerCount, cursorCount] = await Promise.all([
    prisma.service.count(),
    prisma.provider.count(),
    prisma.allocationCursor.count(),
  ]);

  console.log(
    `Seed complete: ${serviceCount} services, ${providerCount} providers, ${cursorCount} allocation cursors.`
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
