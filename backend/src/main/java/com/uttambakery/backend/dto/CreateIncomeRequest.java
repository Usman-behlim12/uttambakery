
package com.uttambakery.backend.dto;

import java.math.BigDecimal;

public record CreateIncomeRequest(
        Long deliveryId,
        BigDecimal costPricePerBox
) {}
