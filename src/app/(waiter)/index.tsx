import React from "react";
import { useAuth } from "@/lib/auth";
import { Empty, Screen } from "@/components/ui";
import OrdersPanel from "@/components/OrdersPanel";

export default function WaiterOrders() {
  const { user } = useAuth();
  if (!user?.restaurantId) {
    return (
      <Screen>
        <Empty title="No restaurant assigned" text="Ask your manager to assign you to a restaurant." />
      </Screen>
    );
  }
  return <OrdersPanel restaurant={user.restaurantId} canManage={false} />;
}
