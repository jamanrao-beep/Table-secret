import React from "react";
import { useAuth } from "@/lib/auth";
import { Empty, Screen } from "@/components/ui";
import OrdersPanel from "@/components/OrdersPanel";

export default function ManagerOrders() {
  const { user } = useAuth();
  if (!user?.restaurantId) {
    return (
      <Screen>
        <Empty title="No restaurant assigned" text="Ask the Super Admin to assign a restaurant to your account." />
      </Screen>
    );
  }
  return <OrdersPanel restaurant={user.restaurantId} canManage />;
}
