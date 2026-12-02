"""Future business interfaces. Not connected or invoked in phase one.
Implement these behind the local server when a real store becomes available.
Never treat local product fields as an authoritative live business response.
"""
from typing import Protocol, Optional
from dataclasses import dataclass
@dataclass(frozen=True)
class Availability:
    sku: str
    price: Optional[float]
    stock: Optional[int]
    verified_at: str
    source: str
class BusinessGateway(Protocol):
    def availability(self, sku: str) -> Availability: ...
    def shipping_status(self, order_id: str) -> dict: ...
    def aftersales_case(self, case_id: str) -> dict: ...
# No concrete gateway is registered; orders, refunds and payments are unavailable.
